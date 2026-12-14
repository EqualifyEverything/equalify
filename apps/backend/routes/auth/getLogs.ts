import { db, event, graphqlQuery } from "#src/utils";
import getLogsResponse from "../../../../shared/types/logs"

//
// GET /auth/getLogs?page=<n>&pageSize=<n>&sortBy=<column>&sortOrder=<asc|desc>
//
// sortBy is one of the Logs table's columns: created_at (the default), user,
// message or audit. Logs with no user or audit sort after the rest either way,
// and the newest comes first among equals so paging is stable.
//
const SORT_FIELDS: Record<string, (direction: string) => object> = {
  created_at: (direction) => ({ created_at: direction }),
  user: (direction) => ({ LogToUser: { name: direction } }),
  message: (direction) => ({ message: direction }),
  audit: (direction) => ({ LogToAudit: { name: direction } }),
};

export const getLogs = async () => {
  const params = (event.queryStringParameters ?? {}) as Record<string, string | undefined>;
  const page = Math.max(0, parseInt(params.page || "0", 10) || 0);
  const pageSize = Math.min(100, Math.max(1, parseInt(params.pageSize || "50", 10) || 50));
  // Only the columns listed above; anything else is the default order
  const sortBy = Object.hasOwn(SORT_FIELDS, params.sortBy ?? "") ? params.sortBy! : "created_at";
  const direction = `${params.sortOrder === "asc" ? "asc" : "desc"}_nulls_last`;
  const orderBy = sortBy === "created_at"
    ? [SORT_FIELDS.created_at(direction)]
    : [SORT_FIELDS[sortBy](direction), { created_at: "desc" }];

  const query = {
    query: `query($limit: Int!, $offset: Int!, $orderBy: [logs_order_by!]){
                logs(limit: $limit, offset: $offset, order_by: $orderBy) {
                    created_at
                    data
                    message
                    LogToUser {
                        name
                        email
                    }
                    LogToAudit {
                        name
                    }
                }
                logs_aggregate {
                    aggregate {
                        count
                    }
                }
            }`,
    variables: {
      limit: pageSize,
      offset: page * pageSize,
      orderBy,
    },
  };
  const response = await graphqlQuery(query) as getLogsResponse;
  if (!response) {
    // graphqlQuery has already logged what Hasura said
    return { statusCode: 500, body: JSON.stringify({ message: "Unable to load logs" }) };
  }
  return response;
};
