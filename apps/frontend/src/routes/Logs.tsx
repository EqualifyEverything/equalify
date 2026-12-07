import { useQuery } from "@tanstack/react-query";
import * as API from "aws-amplify/api";
import getLogsResponse from "../../../../shared/types/logs";
import getLogsResponseLog from "../../../../shared/types/logs";
import { ChangeEvent, useMemo, useState } from "react";
import {
  Column,
  ColumnDef,
  flexRender,
  getCoreRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { FaArrowDown, FaArrowUp } from "react-icons/fa";
import { SkeletonTable } from "#src/components/Skeleton.tsx";
import { StyledButton } from "#src/components/StyledButton.tsx";
import style from './Logs.module.scss';
import { useScrollFade } from "#src/utils/useScrollFade.ts";

export const Logs = () => {
  const [scrollFadeRef, showScrollFade] = useScrollFade();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  // Sorted in the backend across every log, one column at a time. Each
  // column's id is the name getLogs sorts by. Newest first to start with, and
  // there is always a sort, so a header press only ever flips its direction.
  const [sorting, setSorting] = useState<SortingState>([{ id: "created_at", desc: true }]);
  const sortBy = sorting[0]?.id ?? "created_at";
  const sortOrder = sorting[0]?.desc === false ? "asc" : "desc";

  const { data: logs, isLoading, isError } = useQuery({
    // Everything the request depends on, so a new page, size or sort is fetched
    // straight away rather than on the next five-second refresh
    queryKey: ["logs", page, pageSize, sortBy, sortOrder],
    queryFn: async () => {
      return (await (
        await API.get({
          apiName: "auth",
          path: "/getLogs",
          options: { queryParams: { page: page.toString(), pageSize: pageSize.toString(), sortBy, sortOrder } },
        }).response
      ).body.json()) as unknown as getLogsResponse;
    },
    refetchInterval: 5000,
    placeholderData: (previousData) => previousData,
  });

  //console.log(logs);

  interface userObj {
    name:string,
    email:string
  }

  const columns = useMemo<ColumnDef<getLogsResponseLog>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: "Date",
        sortDescFirst: true,
        cell: ({ getValue }) => {
          const theDate = getValue() as string;
          return new Date(theDate).toLocaleString("en-US", {
            dateStyle: 'short'
          }) + " " +
          new Date(theDate).toLocaleString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          });
        },
      },
      
      {
        accessorKey: "LogToUser",
        id: "user",
        header: "User",
        sortDescFirst: false,
        cell: ({ getValue }) => {
            const userObj = getValue() as userObj ?? null;
            return userObj ? `${userObj.name} (${userObj.email})` : "N/A";
        }
      },
      {
        accessorKey: "message",
        header: "Message",
        sortDescFirst: false,
        meta: {
          className: style["message"]
        },
        cell: ({ getValue }) => {
          return getValue();
        },
      },
      {
        accessorKey: "LogToAudit",
        id: "audit",
        header: "Audit",
        sortDescFirst: false,
        cell: ({ getValue }) => {
            const userObj = getValue() as { name:string } ?? null;
            return userObj && userObj.name ? userObj.name : "N/A";
        }
      }
    ],
    []
  );
  const table = useReactTable({
    data: logs?.logs || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: logs ? Math.ceil(logs?.logs_aggregate?.aggregate?.count / pageSize) : 0,
    manualSorting: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
    state: { sorting },
    onSortingChange: (updater) => {
      setSorting(updater);
      // A new order starts from its first page
      setPage(0);
    },
  });

  const handlePageSizeChange = (e: ChangeEvent<HTMLSelectElement>)=>{
      setPageSize(parseInt(e.target.value))
      // The old page number may not exist at the new size
      setPage(0);
    }

  // What a column's sort button will do when pressed, for screen readers
  const sortButtonLabel = (column: Column<getLogsResponseLog, unknown>) => {
    const name = typeof column.columnDef.header === "string" ? column.columnDef.header : column.id;
    return `Sort by "${name}" ${column.getNextSortingOrder() === "asc" ? "ascending" : "descending"}`;
  };

  return (
    <>
      <h1 className="initial-focus-element pb-3">Logs</h1>
      {isError && (
        <div className="text-center py-8">Error Loading Logs Data</div>
      )}
      {isLoading ? (
        <SkeletonTable columns={4} rows={8} headers={["Date", "Message", "User", "Audit"]} />
      ) : (
        <>
          <div className="table-container" style={{ marginBottom : "16px" }}>
            <div className={"table-scroll-wrapper" + (showScrollFade ? " scroll-fade-active" : "")} ref={scrollFadeRef} tabIndex={0} role="region" aria-label="Logs table, scrollable horizontally">
            <table
              aria-label="Logs table"
            >
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="bg-gray-100">
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        scope="col"
                        className="border border-gray-300 px-4 py-2 text-left font-semibold"
                        aria-sort={
                          header.column.getIsSorted() === "asc"
                            ? "ascending"
                            : header.column.getIsSorted() === "desc"
                              ? "descending"
                              : "none"
                        }
                      >
                        {header.isPlaceholder ? null : (
                          <button
                            type="button"
                            className={style["header-sort"]}
                            onClick={header.column.getToggleSortingHandler()}
                            aria-label={sortButtonLabel(header.column)}
                          >
                            <span className={style["header-label"]}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                            {header.column.getIsSorted() === "asc" ? (
                              <FaArrowUp />
                            ) : header.column.getIsSorted() === "desc" ? (
                              <FaArrowDown />
                            ) : (
                              <span className={style["arrow-placeholder"]} />
                            )}
                          </button>
                        )}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length}
                    >
                      No logs found
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row, index) => (
                    <tr
                      key={row.id}
                      >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cell.column.columnDef.meta?.className ?? ""}
                          >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>

            {/* Pagination Controls */}
            <div
              className="pagination"
              role="navigation"
              aria-label="Pagination"
            >
              <div className="pagination-text">
                Showing {logs?.logs?.length || 0} of{" "}
                {logs?.logs_aggregate.aggregate.count || 0} logs
                {logs?.logs_aggregate.aggregate.count &&
                  ` (Page ${page + 1} of ${Math.ceil(logs.logs_aggregate.aggregate.count / pageSize)})`}
              </div>
              <div className="pagination-buttons">
                <div className="page-size-control">
                  <label htmlFor="pageSize">Logs per page:</label>
                  <select id="pageSize" value={pageSize} onChange={handlePageSizeChange}>
                    <option value="10">10</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>
                <div className="pagination-buttons-prev-next">
                  <StyledButton
                    onClick={() => setPage(0)}
                    disabled={page === 0}
                    label="First"
                    variant="light"
                    className="pagination-edge"
                  />
                  <StyledButton
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                    label="Previous"
                    variant="light"
                  />
                  <StyledButton
                    onClick={() => setPage((p) => p + 1)}
                    disabled={
                      !logs || page >= Math.ceil(logs.logs_aggregate.aggregate.count / pageSize) - 1
                    }
                    label="Next"
                    variant="light"
                  />
                  <StyledButton
                    onClick={() =>
                      logs && setPage(Math.ceil(logs.logs_aggregate.aggregate.count / pageSize) - 1)
                    }
                    disabled={
                      !logs || page >= Math.ceil(logs.logs_aggregate.aggregate.count / pageSize) - 1
                    }
                    label="Last"
                    variant="light"
                    className="pagination-edge"
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};
