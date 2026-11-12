import { action } from "@/server/lib/http";
import { StaffController } from "@/server/controllers/staff.controller";

export const GET = action(StaffController.get);
export const PATCH = action(StaffController.update);
