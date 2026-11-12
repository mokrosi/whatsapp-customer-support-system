"use client";

import type { PaginationState } from "@tanstack/react-table";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { PageHeader } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { Input } from "@/components/ui/input";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { CustomerListItem, CustomerSort } from "@/types/api";
import { CustomersTable } from "./customers-table";

type ListResponse = { rows: CustomerListItem[]; total: number };

/** Customer directory: everyone who has written to the support number. */
export function CustomersDirectory() {
  const router = useRouter();
  const { t, fmt } = useI18n();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<CustomerSort>("recent");
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });

  // Debounce typing before hitting the API.
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(query.trim());
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    }, 250);
    return () => clearTimeout(id);
  }, [query]);

  const params = new URLSearchParams({
    sort,
    limit: String(pagination.pageSize),
    offset: String(pagination.pageIndex * pagination.pageSize),
  });
  if (search) params.set("q", search);

  const { data, isLoading, mutate } = useSWR<ListResponse>(`/api/customers?${params}`, fetcher, {
    keepPreviousData: true,
  });
  useSocketEvent("ticket:update", () => void mutate());

  return (
    <div className="min-h-full">
      <PageHeader
        title={t("customers.title")}
        description={t("customers.description")}
        actions={
          data ? (
            <span className="tabular text-xs text-muted-foreground">{t("customers.count", { n: fmt.number(data.total) })}</span>
          ) : null
        }
      />
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("customers.searchPlaceholder")}
              className="h-8 bg-card ps-8 text-[13px]"
              aria-label={t("customers.searchPlaceholder")}
            />
          </div>
          <div className="ms-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{t("customers.sort.label")}</span>
            <SimpleSelect
              value={sort}
              onChange={(v) => {
                setSort(v as CustomerSort);
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
              options={(["recent", "tickets", "name"] as const).map((s) => ({ value: s, label: t(`customers.sort.${s}`) }))}
              className="min-w-36 bg-card"
              aria-label={t("customers.sort.label")}
            />
          </div>
        </div>

        <CustomersTable
          rows={data?.rows ?? []}
          total={data?.total ?? 0}
          isLoading={isLoading && !data}
          searching={Boolean(search)}
          pagination={pagination}
          onPaginationChange={setPagination}
          onOpen={(c) => router.push(`/customers/${c.id}`)}
        />
      </div>
    </div>
  );
}
