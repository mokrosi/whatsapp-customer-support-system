import { action } from "@/server/lib/http";
import { StaffController } from "@/server/controllers/staff.controller";

export const GET = action(StaffController.list);
export const POST = action(StaffController.create);
