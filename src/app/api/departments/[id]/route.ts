import { action } from "@/server/lib/http";
import { StaffController } from "@/server/controllers/staff.controller";

export const PATCH = action(StaffController.updateDepartment);
export const DELETE = action(StaffController.deleteDepartment);
