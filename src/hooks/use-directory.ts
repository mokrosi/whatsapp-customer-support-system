"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { DepartmentDTO, StaffDTO } from "@/types/api";
import { useSocketEvent } from "./use-socket";

export function useDepartments() {
  return useSWR<DepartmentDTO[]>("/api/departments", fetcher);
}

/** All staff with live workload; pushed over the socket on every change. */
export function useStaff() {
  const swr = useSWR<StaffDTO[]>("/api/staff", fetcher);
  useSocketEvent("staff:update", (staff) => void swr.mutate(staff, { revalidate: false }));
  return swr;
}
