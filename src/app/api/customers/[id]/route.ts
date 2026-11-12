import { action } from "@/server/lib/http";
import { CustomersController } from "@/server/controllers/customers.controller";

export const GET = action(CustomersController.detail);
export const PATCH = action(CustomersController.rename);
