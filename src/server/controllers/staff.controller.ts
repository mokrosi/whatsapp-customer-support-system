import type { NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@/server/config/env";
import { badRequest, conflict, forbidden, notFound } from "@/server/lib/errors";
import { intParam, MANAGERS, parseBody, requireUser } from "@/server/lib/http";
import { DepartmentModel } from "@/server/models/department.model";
import { UserModel } from "@/server/models/user.model";
import { AuthService } from "@/server/services/auth.service";
import { DistributionService } from "@/server/services/distribution.service";
import { Realtime } from "@/server/services/realtime.service";
import { StaffService } from "@/server/services/staff.service";
import { ROLES, STAFF_STATUSES } from "@/types/domain";

const StatusSchema = z.object({ status: z.enum(STAFF_STATUSES) });
const UpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().optional(),
  title: z.string().max(80).nullish(),
  role: z.enum(ROLES).optional(),
  maxChats: z.number().int().min(1).max(20).optional(),
  isActive: z.boolean().optional(),
  departmentIds: z.array(z.number().int()).optional(),
  status: z.enum(STAFF_STATUSES).optional(),
  password: z.string().min(8).optional(),
});
const CreateUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  title: z.string().nullish(),
  role: z.enum(ROLES),
  maxChats: z.number().int().min(1).max(20).default(4),
  departmentIds: z.array(z.number().int()).default([]),
  password: z.string().min(8),
});
const DepartmentSchema = z.object({
  name: z.string().min(2).optional(),
  nameAr: z.string().max(60).nullish(),
  description: z.string().optional(),
});
const CreateDepartmentSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be at most 60 characters"),
  description: z.string().trim().max(200, "Description must be at most 200 characters").optional(),
  nameAr: z.string().trim().max(60).optional(),
});

export const StaffController = {
  async list() {
    await requireUser();
    return UserModel.listStaff();
  },

  /** Lightweight list for the header profile switcher. */
  async profiles() {
    await requireUser();
    if (!env.profileSwitcher) return { enabled: false, profiles: [] };
    const staff = await UserModel.listStaff();
    return {
      enabled: true,
      profiles: staff.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name, role: s.role, title: s.title })),
    };
  },

  /** Current user changes their own Available / Away / Offline status. */
  async setMyStatus(req: NextRequest) {
    const user = await requireUser();
    const { status } = await parseBody(req, StatusSchema);
    await UserModel.setStatus(user.id, status);
    if (status === "available") await DistributionService.drainQueue(user.id);
    await Realtime.staff();
    return { status };
  },

  /** One staff member with live workload (admin edit page). */
  async get(_req: NextRequest, p: Record<string, string>) {
    await requireUser(["admin"]);
    const id = intParam(p.id);
    const staff = (await UserModel.listStaff()).find((s) => s.id === id);
    if (!staff) throw notFound("Staff member not found");
    return staff;
  },

  async create(req: NextRequest) {
    await requireUser(["admin"]);
    const data = await parseBody(req, CreateUserSchema);
    if (await UserModel.findByEmail(data.email)) throw conflict("Email already in use", "email_taken");
    const user = await UserModel.create({
      name: data.name,
      email: data.email,
      title: data.title,
      role: data.role,
      maxChats: data.maxChats,
      passwordHash: await AuthService.hashPassword(data.password),
    });
    await UserModel.setDepartments(user.id, data.departmentIds);
    await Realtime.staff();
    return { id: user.id };
  },

  async update(req: NextRequest, p: Record<string, string>) {
    const actor = await requireUser(MANAGERS);
    const id = intParam(p.id);
    const data = await parseBody(req, UpdateUserSchema);
    // Supervisors may only change live status (e.g. mark an absent agent away).
    if (actor.role === "supervisor") {
      const keys = Object.keys(data).filter((k) => data[k as keyof typeof data] !== undefined);
      if (keys.some((k) => k !== "status")) throw badRequest("Only an admin can edit staff profiles.");
    }
    const target = await UserModel.findById(id);
    if (!target) throw notFound("Staff member not found");

    const roleChange = data.role !== undefined && data.role !== target.role;
    const suspending = data.isActive === false && target.isActive;
    if (actor.id === id && (roleChange || data.isActive === false)) {
      throw forbidden("You can't change your own role or suspend your own account.", "self_change");
    }
    if (target.role === "admin" && target.isActive && ((roleChange && data.role !== "admin") || suspending)) {
      if ((await UserModel.countOtherActiveAdmins(id)) === 0) {
        throw conflict("At least one active admin is required.", "last_admin");
      }
    }
    if (data.email) {
      const other = await UserModel.findByEmail(data.email);
      if (other && other.id !== id) throw conflict("Email already in use", "email_taken");
      data.email = data.email.toLowerCase();
    }

    const { departmentIds, status, password, isActive, ...patch } = data;
    if (Object.keys(patch).length) await UserModel.update(id, patch);
    if (password) await UserModel.setPasswordHash(id, await AuthService.hashPassword(password));
    if (departmentIds) await UserModel.setDepartments(id, departmentIds);
    if (status) await UserModel.setStatus(id, status);
    if (suspending) {
      await StaffService.suspend(id, actor.id);
    } else if (isActive === true && !target.isActive) {
      await UserModel.update(id, { isActive: true });
    }
    await DistributionService.drainQueue();
    await Realtime.staff();
    return { ok: true };
  },

  async departments() {
    await requireUser();
    return DepartmentModel.list();
  },

  async createDepartment(req: NextRequest) {
    await requireUser(["admin"]);
    const data = await parseBody(req, CreateDepartmentSchema);
    const row = await DepartmentModel.create(data);
    Realtime.settings();
    return row;
  },

  /** DELETE /api/departments/:id?moveTo=<id> — tickets move to another department. */
  async deleteDepartment(req: NextRequest, p: Record<string, string>) {
    await requireUser(["admin"]);
    const id = intParam(p.id);
    const all = await DepartmentModel.list();
    const dept = all.find((d) => d.id === id);
    if (!dept) throw notFound("Department not found");
    if (dept.isFallback) {
      throw conflict("The fallback queue can't be deleted — unmatched chats are routed there.", "fallback_department");
    }
    const moveParam = req.nextUrl.searchParams.get("moveTo");
    const moveTo = moveParam ? intParam(moveParam, "moveTo") : null;
    if (moveTo !== null && (moveTo === id || !all.some((d) => d.id === moveTo))) throw badRequest("Choose another department");
    if (dept.ticketCount > 0 && moveTo === null) {
      throw conflict("Choose a department to move this department's tickets to.", "department_has_tickets", {
        count: dept.ticketCount,
      });
    }
    await DepartmentModel.remove(id, moveTo);
    Realtime.settings();
    await DistributionService.drainQueue(); // queued tickets may now have an agent
    return { ok: true };
  },

  async updateDepartment(req: NextRequest, p: Record<string, string>) {
    await requireUser(["admin"]);
    const data = await parseBody(req, DepartmentSchema);
    const row = await DepartmentModel.update(intParam(p.id), data);
    Realtime.settings();
    return row;
  },
};
