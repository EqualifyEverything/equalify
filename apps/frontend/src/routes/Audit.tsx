import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDate, useGlobalStore, unformatId } from "../utils";
import * as API from "aws-amplify/api";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
const apiClient = API.generateClient();
import { useEffect, useRef, useState, ChangeEvent } from "react";
import { blockersChartSummary } from "../utils/blockersChartSummary";
import {
  LineChart,
  Line,
  XAxis,
  //YAxis,
  //CartesianGrid,
  Tooltip,
  //Legend,
  ResponsiveContainer,
  YAxis,
  //Dot,
} from "recharts";
import { BlockersTable } from "../components/BlockersTable";
import { BlockersRecommendations } from "../components/BlockersRecommendations";
import { SkeletonChart } from "../components/Skeleton";
import { AuditPagesInput } from "#src/components/AuditPagesInput.tsx";

import { TbHistory, TbMail, TbAlertTriangle, TbReload } from "react-icons/tb";
import { FaAngleDown, FaAngleUp, FaTable } from "react-icons/fa";
import { GrPowerCycle } from "react-icons/gr";

import * as Tabs from "@radix-ui/react-tabs";
import * as Collapsible from "@radix-ui/react-collapsible";
import * as Progress from "@radix-ui/react-progress";

import { createLog } from "#src/utils/createLog.ts";
import {
  AuditEmailSubscriptionInput,
  EmailSubscriptionList,
} from "#src/components/AuditEmailSubscriptionInput.tsx";

import { CustomizedDot, CustomizedActiveDot } from "#src/components/ChartCustomizedDot.tsx";
import { ChartTooltipContent } from "#src/components/ChartTooltipContent.tsx";

import { AuditHeader } from "#src/components/AuditHeader.tsx";

import { Card } from "#src/components/Card.tsx";
import { Drawer } from "vaul-base";
import themeVariables from "../global-styles/variables.module.scss";
//import cardStyles from "../components/Card.module.scss";
import { PiFileMagnifyingGlassBold } from "react-icons/pi";
import { StyledButton } from "#src/components/StyledButton.tsx";
import style from "./Audit.module.scss";
import { StyledLabeledInput } from "#src/components/StyledLabeledInput.tsx";
import { BlockersTableSummary } from "#src/components/BlockersTableSummary.tsx";
//import { FaTableList } from "react-icons/fa6";
//import { stringifyMessage } from "graphql-ws";
import { MdError } from "react-icons/md";

export interface Page {
  url: string;
  type: "html" | "pdf";
}

interface ScanError {
  type: string;
  message: string;
  urlId?: string;
  url?: string;
  timestamp: string;
  details?: object;
}

const formatErrorType = (type: string): string => {
  const errorLabels: Record<string, string> = {
    page_timeout: "Page Timeout",
    network_error: "Network Error",
    no_results: "No Results",
    scan_failed: "Scan Failed",
    blocker_processing_error: "Processing Error",
    scan_timeout: "Scan Timeout",
    url_timeout: "Not Scanned (Timeout)",
    no_urls: "No URLs Configured",
  };
  return errorLabels[type] || type;
};

export const Audit = () => {
  const { auditId: rawAuditId } = useParams();
  const auditId = rawAuditId ? unformatId(rawAuditId) : undefined;
  const queryClient = useQueryClient();
  //const navigate = useNavigate();
  const location = useLocation();
  const [pages, setPages] = useState<Page[]>([]);
  const [emailNotifications, setEmailNotifications] = useState<string | null>(
    null
  );
  const [emailNotificationsCount, setEmailNotificationsCount] =
    useState<number>(
      emailNotifications ? JSON.parse(emailNotifications).emails.length : 0
    );
  const [showUrlInput, setShowUrlInput] = useState<boolean>(false);
  //const [showAllScans, setShowAllScans] = useState<boolean>(false);
  const [chartRange, setChartRange] = useState<number>(90);
  const [selectedScanErrors, setSelectedScanErrors] = useState<ScanError[]>([]);
  const isShared = location.pathname.startsWith("/shared/");
  const isQuickScan = location.pathname.startsWith("/quick-scans/");
  const { setAnnounceMessage } = useGlobalStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get("view");
  const blockersTableView =
    viewParam === "detailed" || viewParam === "recommendations" ? viewParam : "summary";
  const blockersTableViewLabels: Record<string, string> = {
    summary: "Summary View",
    detailed: "Detailed View",
    recommendations: "Recommendations",
  };
  const setBlockersTableView = (value: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === "detailed" || value === "recommendations") next.set("view", value);
      else next.delete("view"); // "summary" is the default, keep the URL clean
      if (value !== "detailed") next.delete("scan"); // scan history is Detailed-only
      return next;
    });
  };
  // Detailed view scan history (?scan=<id>). Only a past scan counts — a
  // missing/unknown id or the latest scan's id just shows the latest scan.
  const setHistoricalScanId = (scanId: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (scanId) next.set("scan", scanId);
      else next.delete("scan");
      next.delete("page"); // page numbers don't carry across scans
      return next;
    });
  };

  useEffect(() => {
    if (emailNotifications)
      setEmailNotificationsCount(JSON.parse(emailNotifications).emails.length);
  }, [emailNotifications]);

  const { data: urls, isSuccess } = useQuery({
    queryKey: ["urls", auditId],
    queryFn: async () =>
      ((
        await apiClient.graphql({
          query: `query($audit_id: uuid){urls(where:{audit_id:{_eq:$audit_id}},order_by: {created_at: desc}) {id url type}}`,
          variables: { audit_id: auditId },
        })
      ) as any).data?.urls,
    initialData: [],
  });

  const { data: scans } = useQuery({
    queryKey: ["scans", auditId],
    queryFn: async () =>
      ((
        await apiClient.graphql({
          query: `query($audit_id: uuid){scans(where:{audit_id:{_eq:$audit_id}},order_by: {created_at: asc}) {id created_at percentage status errors blocker_count}}`,
          variables: { audit_id: auditId },
        })
      ) as any)?.data?.scans,
    initialData: [],
    refetchInterval: (query) => {
      const hasActiveScan = (query.state.data as any[])?.some(
        (s) => s.status !== "complete" && s.status !== "failed"
      );
      return hasActiveScan ? 2000 : false;
    },
  });

  // The scans poll above is the only query that auto-refreshes while a scan runs.
  // Everything derived from the scan's results (chart, summary cards, most-common
  // lists, the blockers table) only fetches once on mount, so once the scan flips
  // to complete/failed we need to explicitly invalidate them - otherwise the page
  // keeps showing pre-scan data until a manual refresh.
  const previousScanStatusRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const lastScan = scans?.[scans.length - 1];
    const currentStatus = lastScan?.status;
    const previousStatus = previousScanStatusRef.current;
    const wasActive =
      previousStatus !== undefined &&
      previousStatus !== "complete" &&
      previousStatus !== "failed";
    const isNowTerminal = currentStatus === "complete" || currentStatus === "failed";

    if (wasActive && isNowTerminal) {
      queryClient.invalidateQueries({ queryKey: ["auditChart", auditId] });
      queryClient.invalidateQueries({ queryKey: ["auditSummary", auditId] });
      queryClient.invalidateQueries({ queryKey: ["mostCommonUrls", auditId] });
      queryClient.invalidateQueries({ queryKey: ["mostCommonBlockers", auditId] });
      queryClient.invalidateQueries({ queryKey: ["auditBlockers", auditId] });
    }

    previousScanStatusRef.current = currentStatus;
  }, [scans, auditId, queryClient]);

  useEffect(() => {
    setPages(urls);
  }, [urls]);

  // Finished scans, newest first; [0] is the one the report shows by default.
  // Scans archived before the stale_blockers table existed (June 2026) kept only
  // part of their blockers, so the history picker doesn't offer them. The latest
  // scan is always kept: it reads live data and is what the report shows anyway.
  const SCAN_HISTORY_SINCE = Date.parse("2026-06-01T00:00:00Z");
  const finishedScans = (scans ?? [])
    .filter((s: any) => s.status === "complete" || s.status === "failed")
    .reverse()
    .filter((s: any, i: number) => i === 0 || Date.parse(s.created_at) >= SCAN_HISTORY_SINCE);
  const scanParam = searchParams.get("scan");
  const historicalScan =
    blockersTableView === "detailed" && scanParam
      ? finishedScans.slice(1).find((s: any) => s.id === scanParam)
      : undefined;

  //console.log(auditId);
  const { data: audit, refetch: refetchAudit } = useQuery({
    queryKey: ["audit", auditId],
    queryFn: async () =>
      ((
        await apiClient.graphql({
          query: `query($audit_id: uuid!){audits_by_pk(id:$audit_id) {id name email_notifications interval remote_csv_url remote_csv_error tag_assignments(order_by: {tag: {name: asc}}) {tag {id name}}}}`,
          variables: { audit_id: auditId },
        })
      ) as any)?.data?.audits_by_pk,
  });

  const { data: chartData, isLoading: isChartLoading, isFetching: isChartFetching } = useQuery({
    queryKey: ["auditChart", auditId, chartRange],
    // Keep showing the previous range's data while a new range loads instead of
    // unmounting the card - avoids the layout collapsing/popping back on every
    // date-range change. The (isChartFetching && !isChartLoading) spinner below
    // signals that a refresh is in flight.
    placeholderData: (previousData: any) => previousData,
    queryFn: async () => {
      const results = await (
        await API.get({
          apiName: isShared ? "public" : "auth",
          path: "/getAuditChart",
          options: {
            queryParams: { id: auditId!, days: chartRange.toString() },
          },
        }).response
      ).body.json();
      //console.log(results);
      return results;
    },
    //refetchInterval: 5000,
  });

  // After the Date Range changes, say what the chart now shows. The chart
  // updates in place without moving focus, so otherwise VoiceOver users hear
  // only the new option and can't tell whether (or when) anything changed. A
  // polite status region waits until the new value has been read out.
  const chartRangeChanged = useRef(false);
  const [chartRangeStatus, setChartRangeStatus] = useState("");
  useEffect(() => {
    if (!chartRangeChanged.current || isChartFetching) return;
    const data = (chartData as any)?.data;
    // Still the previous range's placeholder data
    if ((chartData as any)?.period_days !== chartRange) return;
    chartRangeChanged.current = false;
    const blockers = data?.length ? data[data.length - 1].blockers : null;
    const message = blockers === null
      ? `Showing the last ${chartRange} days.`
      : `Showing the last ${chartRange} days: ${blockers.toLocaleString()} ${blockers === 1 ? "blocker" : "blockers"}.`;
    // Cleared first so the same message twice in a row is still read out
    setChartRangeStatus("");
    window.setTimeout(() => setChartRangeStatus(message), 100);
  }, [chartData, isChartFetching, chartRange]);

  const handleUrlInput = async (_changedPages: Page[]) => {
    // just here to have a void function to hand to AuditPagesInput
    //console.log("Url Input...");
  };

  const addUrls = async (changedPages: Page[]) => {
    //TODO this should really be a mutation that accepts an array, not a loop
    for (const changedPage of changedPages) {
      await apiClient.graphql({
        query: `mutation ($audit_id: uuid, $url: String, $type: String) {
                insert_urls_one(object: {audit_id: $audit_id, url: $url, type: $type}) {id}
            }`,
        variables: {
          audit_id: auditId,
          url: changedPage.url,
          type: changedPage.type,
        },
      });

      await createLog(`URL added ${changedPage.url}`, auditId, {
        url: changedPage.url,
        type: changedPage.type,
      });
    }
    await queryClient.refetchQueries({ queryKey: ["urls", auditId] });
    // aria
    setAnnounceMessage(
      `Added ${changedPages.length} URLs to audit ${audit.name}.`,
      "success"
    );

    console.log("DB update complete.");
  };

  const removeUrls = async (changedPages: Page[]) => {
    console.log(`removing ${changedPages.length} URLs from db...`);
    for (const row of changedPages) {
      console.log(`removing ${row.url}`);
      await apiClient.graphql({
        query: `mutation($audit_id:uuid,$url:String) {delete_urls(where: {audit_id: {_eq: $audit_id}, url: {_eq: $url}}) {affected_rows}}`,
        variables: {
          audit_id: auditId,
          url: row.url,
        },
      });

      await createLog(`URL removed ${row.url}`, auditId, {
        url: row.url,
        type: row.type,
      });
    }

    await queryClient.refetchQueries({ queryKey: ["urls", auditId] });

    // aria
    setAnnounceMessage(
      `Removed ${changedPages.length} URLs from audit ${audit.name}.`,
      "success"
    );

    console.log("DB update complete.");
  };

  const updateUrlType = async (changedPage: Page) => {
    //console.log(changedPage);
    const updatedPage = await apiClient.graphql({
      query: `
        mutation ($audit_id: uuid, $url: String, $type: String) {
            update_urls(
                where: {
                    audit_id: {_eq: $audit_id},
                    _and: {url: {_eq: $url}}
                }, _set: {type: $type}
            ) 
                {
                    returning {
                        audit_id
                        type
                        updated_at
                        url
                        user_id
                }
            }
        }`,
      variables: {
        audit_id: auditId,
        url: changedPage.url,
        type: changedPage.type,
      },
    });
    console.log("DB Updated with new URL Type.", updatedPage);

    // aria & logging
    setAnnounceMessage(
      `Changed ${changedPage.url} to type ${changedPage.type}.`,
      "success"
    );
    await createLog(
      `Changed ${changedPage.url} to type ${changedPage.type}.`,
      auditId
    );
  };

  useEffect(() => {
    //console.log(audit);
    if (audit?.email_notifications) {
      //console.log("setting email notifications");
      setEmailNotifications(audit.email_notifications);
    }
  }, [audit]);

  const updateEmailNotifications = async (newValue: EmailSubscriptionList) => {
    //throw new Error("Function not implemented.");
    if (emailNotifications !== JSON.stringify(newValue)) {
      const newEmails = JSON.stringify(newValue);
      //console.log("Updating email notifications:", newEmails);
      //console.log("Email count", JSON.parse(newEmails).emails.length);
      setEmailNotificationsCount(JSON.parse(newEmails).emails.length);

      const updatedEmailNotifications = await apiClient.graphql({
        query: `mutation ($audit_id:uuid, $emails: String) {
                update_audits(where: {id: {_eq: $audit_id}}, _set: {email_notifications: $emails}) {
                  returning {
                    email_notifications
                  }
                }
              }`,
        variables: {
          audit_id: auditId,
          emails: newEmails,
        },
      });
      refetchAudit();
    }
  };

  const URL_SOFT_LIMIT = 10_000;

  const updateAuditInterval = async (newValue: string) => {
    if (newValue === "Daily" && pages.length >= URL_SOFT_LIMIT) {
      const proceed = window.confirm(
        `Setting daily scans for an audit with ${pages.length.toLocaleString()} URLs will use significant resources. Continue?`
      );
      if (!proceed) return;
    }
    //console.log("Updating audit interval:", newValue);
    const updatedInterval = await apiClient.graphql({
      query: `mutation ($audit_id:uuid, $interval: String) {
                update_audits(where: {id: {_eq: $audit_id}}, _set: {interval: $interval}) {
                  returning {
                    interval
                  }
                }
              }`,
      variables: {
        audit_id: auditId,
        interval: newValue,
      },
    });
    refetchAudit();
  };

  const refreshUrlsFromCsv = async () => {
    //console.log("Refreshing URL list from remote...")
    const resp = (await API.get({
      apiName: isShared ? "public" : "auth",
      path: "/syncFromRemoteCsv",
      options: {
        queryParams: { id: auditId! },
      },
    }).response);
    refetchAudit();
    await queryClient.refetchQueries({ queryKey: ["urls"] });
    const out = await resp.body.json() as any;
    if (out.message) {
      setAnnounceMessage(
        out.message,
        "success"
      )
    } else {
      setAnnounceMessage(
        "There was a problem updating the CSV URL!",
        "error"
      )
    }

  }

  const updateAuditRemoteCsv = async (newValue: string) => {
    //console.log("Updating remote CSV value:", newValue);
    const updatedRemoteCsvUrl = await apiClient.graphql({
      query: `mutation ($audit_id:uuid, $remote_csv_url: String) {
                update_audits(where: {id: {_eq: $audit_id}}, _set: {remote_csv_url: $remote_csv_url}) {
                  returning {
                    remote_csv_url
                  }
                }
              }`,
      variables: {
        audit_id: auditId,
        remote_csv_url: newValue,
      },
    });
    setAnnounceMessage(
      `Changed remote CSV URL to ${newValue}.`,
      "success"
    );
    if(updatedRemoteCsvUrl){
      refreshUrlsFromCsv();
    }
    //refetchAudit();
    //await queryClient.refetchQueries({ queryKey: ["urls"] });
  };

  /* TODO: implement function to set table filter by URL or by value 
    const setFilterAndOpenDetails = (type:string, value:string) => {
      switch(type){
        case "url":
          set
      }
      setBlockersTableView("detailed")
    }
   */

  return (
    <div className={style.Audit}>
      {isShared && (
        <div className={style["shared-banner"]} role="banner">
          <span>You are viewing a shared accessibility report.</span>
          <Link to="/login">Log in</Link>
        </div>
      )}
      {/* {!isShared && <Link to={"/audits"} className="back-link">← Go Back</Link>}
       */}
      <AuditHeader
        isShared={isShared}
        isQuickScan={isQuickScan}
        queryClient={queryClient}
        audit={audit}
        auditId={auditId}
        scans={scans}
      />
      {/* For quick scans, skip everything above Audit Report */}
      {!isQuickScan && (() => {
        const hasNoScans = !scans || scans.length === 0;
        const hasActiveScan = scans && scans.length > 0 &&
          scans[scans.length - 1].status !== "complete" &&
          scans[scans.length - 1].status !== "failed";
        const currentScan = scans?.[scans.length - 1];

        // Not scanned yet state
        if (hasNoScans) {
          return (
            <Card variant="dark">
              <div style={{ padding: "40px 20px", textAlign: "center" }}>
                <h2 style={{ marginBottom: "16px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  <TbHistory className="icon-small" />
                  Not Yet Scanned
                </h2>
                <p style={{ color: themeVariables.white, marginBottom: "16px", maxWidth: "500px", margin: "0 auto 16px" }}>
                  This audit hasn't been scanned yet. Add URLs below and run your first scan to discover accessibility blockers.
                </p>
              </div>
            </Card>
          );
        }

        // Active scan in progress
        if (hasActiveScan && currentScan) {
          const urlCount = urls?.length || 0;
          const isLargeScan = urlCount >= 100;
          const slowPageCount = (currentScan.errors as ScanError[] | undefined)?.filter(
            (e) => e.type === 'page_timeout'
          ).length ?? 0;
          return (
            <Card variant="dark">
              <div style={{ padding: "20px 20px" }}>
                <h2 id="scan-progress-heading" style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <GrPowerCycle className="icon-small" style={{ animation: "spin 1s linear infinite" }} />
                  Scanning...
                </h2>
                <p style={{ marginBottom: "24px", color: themeVariables.white, opacity: 0.85, lineHeight: 1.5 }}>
                  {isLargeScan ? (
                    <>
                      Large audits with {urlCount.toLocaleString()} URLs can take <strong>several hours</strong> to complete — total time depends on how quickly each origin site responds. You can safely close this page; the scan continues running in the background.
                      {emailNotificationsCount === 0 && (
                        <> We recommend enabling <strong>Email Notifications</strong> above so you're alerted when results are ready.</>
                      )}
                    </>
                  ) : (
                    <>You can safely close this page; the scan continues running in the background. The report will refresh automatically when it's done.</>
                  )}
                  {slowPageCount > 0 && (
                    <>
                      {" "}
                      <strong>{slowPageCount.toLocaleString()}</strong> {slowPageCount === 1 ? "page has" : "pages have"} responded too slowly so far (over 30 seconds) and could not be fully scanned.
                    </>
                  )}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <Progress.Root
                    value={currentScan.percentage || 0}
                    className="w-full bg-gray-200 h-6 rounded-full overflow-hidden"
                    style={{ flex: 1, height: "24px", backgroundColor: "rgba(255,255,255,0.2)", borderRadius: "12px", overflow: "hidden" }}
                  >
                    <Progress.Indicator
                      style={{
                        width: "100%",
                        height: "100%",
                        backgroundColor: themeVariables.green,
                        transition: "transform 0.3s ease",
                        transform: `translateX(-${100 - (currentScan.percentage || 0)}%)`,
                      }}
                    />
                  </Progress.Root>
                  <span style={{ fontWeight: "bold", fontSize: "1.25em", minWidth: "60px", textAlign: "right" }}>
                    {currentScan.percentage || 0}%
                  </span>
                </div>
              </div>
            </Card>
          );
        }

        // Check if the last scan timed out (set by the stuck-scan sweep in
        // backend runEveryMinute.ts; `details` carries the page counts)
        const scanTimeout = (currentScan?.errors as ScanError[] | undefined)?.find(
          (e) => e.type === 'scan_timeout'
        );
        const timeoutDetails = (scanTimeout?.details ?? {}) as {
          totalPages?: number;
          unscannedPages?: number;
          listedPages?: number;
          capped?: boolean;
          inactivityMinutes?: number;
        };
        // Results that still arrive after the close-out clear their url_timeout
        // entries (scanWebhook), so count what's still listed - unless the list
        // was capped, in which case only the summary knows the real number.
        const remainingUrlTimeouts = ((currentScan?.errors as ScanError[] | undefined) ?? []).filter(
          (e) => e.type === 'url_timeout'
        ).length;
        const listCapped = timeoutDetails.capped === true;
        const unscannedPages =
          timeoutDetails.unscannedPages == null
            ? undefined
            : listCapped
              ? timeoutDetails.unscannedPages
              : remainingUrlTimeouts;
        const totalPages = timeoutDetails.totalPages;

        // Completed scan - show timeout notice if applicable, then chart
        return (
          <>
            {scanTimeout && (
              <Card variant="dark">
                <div style={{ padding: "20px 0", display: "flex", alignItems: "center", gap: "12px" }}>
                  <TbAlertTriangle style={{ fontSize: "1.5em", color: themeVariables.yellow || "#f0ad4e", flexShrink: 0 }} />
                  <div>
                    <h3 style={{ margin: 0 }}>Scan Timed Out</h3>
                    <p style={{ margin: "4px 0 0", color: themeVariables.white, fontSize: "0.9em" }}>
                      {timeoutDetails.inactivityMinutes
                        ? `The last scan stopped after ${timeoutDetails.inactivityMinutes} minutes without progress.`
                        : 'The last scan did not complete within the expected time.'}
                      {unscannedPages != null && totalPages != null && totalPages > 0 ? (
                        unscannedPages === 0 ? (
                          <>
                            {' '}Every page has since reported back, so the report below is complete apart from any pages listed under{' '}
                            <strong>Errors During Scan</strong>.
                          </>
                        ) : (
                          <>
                            {' '}<strong>{unscannedPages.toLocaleString()}</strong> of {totalPages.toLocaleString()} pages
                            {unscannedPages === 1 ? ' was' : ' were'} never scanned.
                            {listCapped
                              ? ` ${(timeoutDetails.listedPages ?? 0).toLocaleString()} of them are listed under `
                              : unscannedPages === 1 ? " It's listed under " : " They're listed under "}
                            <strong>Errors During Scan</strong> below; results for every other page are shown as usual.
                          </>
                        )
                      ) : currentScan.percentage != null && currentScan.percentage > 0 && currentScan.percentage < 100 ? (
                        ` Only ${currentScan.percentage}% of pages were scanned.`
                      ) : (
                        ' Some results may be missing.'
                      )}
                      {' '}This usually means the scanning queue stalled, not that your site has a problem. Try rescanning — if the same pages keep failing, they may be unreachable from Equalify's scanners.
                    </p>
                  </div>
                </div>
              </Card>
            )}
            <Card variant="dark" className="blockers-chart">
              {isChartLoading && <SkeletonChart />}
              {!isChartLoading && chartData && (chartData as any)?.data && (chartData as any).data.length > 0 && (
                <div>
                  <div className="blockers-chart-heading-wrapper">
                    <div>
                      <h2 id="blockers-chart-heading">
                        <TbHistory className="icon-small" />
                        {chartData.data[
                          chartData.data.length - 1
                        ].blockers.toLocaleString()}{" "}
                        Blockers
                      </h2>
                      <span className="font-small">
                        Last {chartData.period_days} Days:
                        {/* Visual only: a live region that appears already
                            holding its content, with only an aria-label for
                            text, isn't reliably read by VoiceOver. The
                            result is announced below instead. */}
                        {isChartFetching && (
                          <span
                            aria-hidden="true"
                            style={{ marginLeft: 8, display: "inline-flex", verticalAlign: "middle" }}
                          >
                            <GrPowerCycle className="icon-small" style={{ animation: "spin 1s linear infinite" }} />
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="chart-ranger-select">
                      {/* No aria-label: it overrode this visible label, so
                          VoiceOver (and its Form Controls rotor) said "Select
                          Date Range", which doesn't match what's on screen
                          for voice control users either */}
                      <label htmlFor="chart-range-select">Date Range</label>
                      <select
                        id="chart-range-select"
                        name="ChartRangeSelect"
                        value={chartRange}
                        onChange={(event: ChangeEvent<HTMLSelectElement>) => {
                          chartRangeChanged.current = true;
                          setChartRange(parseInt(event.target.value));
                        }}
                      >
                        <option value={7}>Week</option>
                        <option value={30}>Month</option>
                        <option value={90}>Quarter</option>
                        <option value={365}>Year</option>
                      </select>
                      <span role="status" className="sr-only">{chartRangeStatus}</span>
                    </div>
                  </div>
                  {/* The tab names say what each view is, so there's no
                      per-tab description: VoiceOver read it again on every
                      tab, after every arrow press. What the chart shows, and
                      that the table has every value, is in the chart's own
                      name instead. */}
                  <Tabs.Root
                    defaultValue="chart"
                    orientation="horizontal"
                    className="chart-tabs"
                  >
                    <Tabs.List aria-label="Blockers over time">
                      <Tabs.Trigger value="chart" className="trigger">
                        Chart View
                      </Tabs.Trigger>
                      <Tabs.Trigger value="table" className="trigger">
                        Table View
                      </Tabs.Trigger>
                    </Tabs.List>
                    {/* The chart itself takes focus (for its keyboard tooltip),
                        so the panel doesn't need to be a Tab stop as well */}
                    <Tabs.Content value="chart" tabIndex={-1}>
                      <ResponsiveContainer width="100%" height={170}>
                        <LineChart
                          data={chartData.data}
                          //margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                          accessibilityLayer={true}
                          // Recharts makes an accessible chart role="application",
                          // which puts VoiceOver in a mode that passes keys
                          // straight to the chart and reads nothing useful.
                          // As an image with a summary, VoiceOver reads the
                          // trend in one go and points to the table for detail.
                          role="img"
                          aria-label={blockersChartSummary((chartData as any).data, (chartData as any).period_days)}
                          margin={{
                            top: 10,
                            right: 10,
                            left: -20,
                            bottom: 5,
                          }}
                        >
                          {/* <CartesianGrid strokeDasharray="6 6" />
                     */}
                          <XAxis
                            dataKey="date"
                            type={"category"}
                            /* label={{
                              value: "Date",
                              position: "insideBottom",
                              offset: -5,
                            }} */
                            tickFormatter={(value, index) => {
                              if (index % 2) return "";
                              //console.log(value);
                              //if(index%5 === 0) return "";
                              const parsed = value.split("-").map(Number);
                              const date = new Date(parsed[0], parsed[1]-1, parsed[2]);
                              return date.toLocaleDateString("en-US", {
                                month: "numeric",
                                day: "numeric",
                              });
                            }}
                            tickMargin={8}
                          />
                          <YAxis
                            //axisLine={false}
                            orientation="left"
                            label={{
                              value: "Blockers",
                              angle: -90,
                              position: "insideLeft",
                            }}
                            tickFormatter={(value: number) => {
                              if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
                              if (value >= 1_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
                              return String(value);
                            }}
                          />
                          <Tooltip content={<ChartTooltipContent />} />
                          {/* <Legend /> */}
                          <Line
                            type="monotone"
                            dataKey="blockers"
                            stroke={themeVariables.white}
                            strokeWidth={4}
                            dot={CustomizedDot}
                            activeDot={CustomizedActiveDot}
                            name="Blockers"
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </Tabs.Content>
                    <Tabs.Content value="table">
                      {((chartData as any).individualScans ?? []).length === 0 ? (
                        <p>No scans in the last {(chartData as any).period_days} days.</p>
                      ) : (
                      <div className={style["blockers-data-table"]}>
                        <div className={"table-container card-table"}>
                          <table>
                            {/* Named for what's in it: the heading it used
                                to borrow ("1,234 Blockers") is just today's count */}
                            <caption className="sr-only">Scans in the last {(chartData as any).period_days} days</caption>
                            <thead>
                              <tr>
                                <th scope="col">Scan Date</th>
                                <th scope="col">Time</th>
                                <th scope="col">URLS</th>
                                {/* <th scope="col">Successful Scans</th> */}
                                <th scope="col">Blockers</th>
                                <th scope="col">Errors</th>
                              </tr>
                            </thead>
                            <tbody>
                              {((chartData as any).individualScans ?? []).map((row: any) => (
                                <tr key={row.timestamp}>
                                  <td>
                                    {new Date(row.timestamp).toLocaleDateString(
                                      "en-US",
                                      {
                                        weekday: "short",
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                      }
                                    )}
                                  </td>
                                  <td>
                                    {new Date(row.timestamp).toLocaleTimeString(
                                      "en-US",
                                      { hour: "numeric", minute: "2-digit" }
                                    )}
                                  </td>
                                  <td>{row.pagesCount}</td>{/*
                                  <td>{row.processedPagesCount}</td> */}
                                  <td>{row.blockers}</td>
                                  <td
                                    style={
                                      row.errorsCount > 0
                                        ? { color: themeVariables.red, fontWeight: "bold" }
                                        : undefined
                                    }
                                  >
                                    {row.errorsCount}
                                    {row.hasTimeoutError ? " (timeout)" : ""}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      )}
                    </Tabs.Content>
                  </Tabs.Root>
                </div>
              )}
            </Card>
          </>
        );
      })()}

      <div className={"cards-62-38 " + style["scan-cards-area"]}>
        <Card variant="light" className={style["urls-card"]}>
          <Collapsible.Root
            className="CollapsibleRoot"
            open={showUrlInput}
            onOpenChange={setShowUrlInput}
          >
            <div className={style["scan-url-card-header"]}>
              <h2>
                <PiFileMagnifyingGlassBold className="icon-small" />
                {pages.length} URL{pages.length > 1 ? "s" : ""} Included
              </h2>


              {audit && (
                <StyledLabeledInput>
                  <label htmlFor="scanFrequency">Scan Frequency:</label>
                  <select
                    id="scanFrequency"
                    name="scanFrequency"
                    className={themeVariables["input-element"]}
                    value={audit.interval}
                    onChange={(event: ChangeEvent<HTMLSelectElement>) => {
                      event.preventDefault();
                      updateAuditInterval(event.target.value);
                    }}
                  >
                    <option>Manually</option>
                    <option>Daily</option>
                    <option>Weekly</option>
                    <option>Monthly</option>
                  </select>
                </StyledLabeledInput>
              )}
            </div>

            <div>

              {audit?.remote_csv_url ? (
                <Card variant="inset-light" className={style["remote-csv-area"]}>
                  <div className={style["remote-csv-area-inputs"]}>
                    <StyledLabeledInput className={style["remote-csv-area-inputs-labeled-input"]}>
                      <label htmlFor="remote-csv-input">Remote CSV URL</label>
                      <input
                        value={audit?.remote_csv_url}
                        id="remote-csv-input"
                        onChange={(event: ChangeEvent<HTMLInputElement>) => {
                          event.preventDefault();
                          updateAuditRemoteCsv(event.target.value);
                        }}
                      />
                    </StyledLabeledInput>
                    <StyledButton
                      icon={<TbReload />}
                      label="Refresh URL list from CSV"
                      onClick={refreshUrlsFromCsv}
                      showLabel={false}
                      variant="naked"
                    />
                  </div>
                  {audit.remote_csv_error &&
                    <Card variant="short-error">
                      <MdError className="icon-small" /><div className="font-small"><b>There was a problem with your CSV.</b>{audit.remote_csv_error}</div></Card>
                  }
                  <p className="font-small" style={{ marginBottom: 0 }}>This audit will automatically update the list of URLs scanned from the CSV above.</p>
                </Card>
              ) : (null)}

            </div>
            <div>
              {scans && scans?.length > 0 && (
                <div>
                  <div className="font-small">
                    {/*console.log(scans[scans.length - 1])*/}
                    Last Scan: {formatDate(scans[scans.length - 1].created_at)}{" "}
                    {scans[scans.length - 1].status && (
                      <span
                        style={{
                          textTransform: "capitalize",
                          fontWeight: "bold",
                          color:
                            scans[scans.length - 1].status === "complete"
                              ? themeVariables.green
                              : scans[scans.length - 1].status === "failed"
                                ? themeVariables.red
                                : "inherit",
                        }}
                      >
                        ({scans[scans.length - 1].status})
                      </span>
                    )}
                  </div>
                  {/* Display scan errors if any */}
                  {scans[scans.length - 1].errors &&
                    scans[scans.length - 1].errors.length > 0 && (
                      <div>
                        <Drawer.Root
                          direction="right"
                          shouldScaleBackground
                          setBackgroundColorOnScale={false}
                          onOpenChange={(open) => {
                            if (open) {
                              setSelectedScanErrors(
                                scans[scans.length - 1].errors
                              );
                            }
                          }}
                        >
                          <Drawer.Trigger
                            aria-label={`View ${scans[scans.length - 1].errors.length} scan errors`}
                            className={style["view-errors-button"]}
                          >
                            <TbAlertTriangle />
                            <span>{
                              scans[scans.length - 1].errors.length +
                              " Error" +
                              (scans[scans.length - 1].errors.length > 1 ? "s" : "") +
                              " During Scan"
                            }</span>
                          </Drawer.Trigger>
                          <Drawer.Portal>
                            <Drawer.Overlay className="drawer-overlay" />
                            <Drawer.Content className="drawer-content">
                              <div className="drawer-content-inner">
                                <h4
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    margin: "0 0 16px 0",
                                  }}
                                >
                                  <TbAlertTriangle
                                    style={{ color: themeVariables.red }}
                                    aria-hidden="true"
                                  />
                                  Scan Errors ({selectedScanErrors.length})
                                </h4>
                                <p style={{ marginBottom: "16px" }}>
                                  The following pages encountered errors during
                                  scanning:
                                </p>
                                <div
                                  style={{
                                    maxHeight: "60vh",
                                    overflowY: "auto",
                                  }}
                                >
                                  {selectedScanErrors.map(
                                    (err: ScanError, idx: number) => (
                                      <div
                                        key={idx}
                                        style={{
                                          marginBottom: "16px",
                                          padding: "12px",
                                          backgroundColor: `${themeVariables.red}10`,
                                          borderRadius: "4px",
                                          border: `1px solid ${themeVariables.red}30`,
                                        }}
                                      >
                                        <div style={{ marginBottom: "8px" }}>
                                          <span
                                            style={{
                                              display: "inline-block",
                                              padding: "2px 8px",
                                              backgroundColor: `${themeVariables.red}20`,
                                              borderRadius: "4px",
                                              fontSize: "0.875em",
                                              fontWeight: "bold",
                                            }}
                                          >
                                            {formatErrorType(err.type)}
                                          </span>
                                        </div>
                                        {err.url && (
                                          <div
                                            style={{
                                              marginBottom: "8px",
                                              wordBreak: "break-all",
                                            }}
                                          >
                                            <strong>URL:</strong>{" "}
                                            <a
                                              href={err.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                            >
                                              {err.url}
                                            </a>
                                          </div>
                                        )}
                                        {err.message && (
                                          <Collapsible.Root>
                                            <Collapsible.Trigger
                                              style={{
                                                background: "none",
                                                border: "none",
                                                cursor: "pointer",
                                                textDecoration: "underline",
                                                padding: 0,
                                                color: "inherit",
                                                fontSize: "0.875em",
                                              }}
                                            >
                                              View error details
                                            </Collapsible.Trigger>
                                            <Collapsible.Content>
                                              <pre
                                                style={{
                                                  margin: "8px 0 0 0",
                                                  padding: "8px",
                                                  backgroundColor:
                                                    themeVariables.black,
                                                  color: themeVariables.paper,
                                                  borderRadius: "4px",
                                                  fontSize: "0.75em",
                                                  whiteSpace: "pre-wrap",
                                                  wordBreak: "break-word",
                                                }}
                                              >
                                                {err.message}
                                                {err.timestamp && (
                                                  <>
                                                    {"\n\n"}Time:{" "}
                                                    {new Date(
                                                      err.timestamp
                                                    ).toLocaleString()}
                                                  </>
                                                )}
                                              </pre>
                                            </Collapsible.Content>
                                          </Collapsible.Root>
                                        )}
                                      </div>
                                    )
                                  )}
                                </div>
                                <Drawer.Close className="drawer-content-close">
                                  Close
                                </Drawer.Close>
                              </div>
                            </Drawer.Content>
                          </Drawer.Portal>
                        </Drawer.Root>
                      </div>
                    )}
                </div>
              )}

              <Collapsible.Trigger asChild>
                <StyledButton
                  variant="naked"
                  label={
                    isShared ? "View Audit URLs" : "View or Edit Audit URLs"
                  }
                  icon={!showUrlInput ? <FaAngleDown /> : <FaAngleUp />}
                  onClick={() => { }}
                />
              </Collapsible.Trigger>
            </div>
            <Collapsible.Content>
              <form>
                <AuditPagesInput
                  initialPages={pages}
                  setParentPages={handleUrlInput}
                  addParentPages={addUrls}
                  removeParentPages={removeUrls}
                  updateParentPageType={updateUrlType}
                  returnMutation
                  isShared={isShared || audit?.remote_csv_url}
                />
              </form>
            </Collapsible.Content>
          </Collapsible.Root>
        </Card>
        <Card variant="light">
          {emailNotifications && (
            <div>
              <h2>
                <TbMail className="icon-small" /> Email Notifications
              </h2>
              <span className="font-small">
                {emailNotificationsCount > 0
                  ? `${emailNotificationsCount} Email Notifications`
                  : "No Email Notifications"}
              </span>
              <div>
                <AuditEmailSubscriptionInput
                  initialValue={JSON.parse(emailNotifications)}
                  onValueChange={updateEmailNotifications}
                />
              </div>
            </div>
          )}
        </Card>
      </div>
      {
        chartData?.data
        && chartData.data.length > 0
        && auditId
        && pages
        && scans
        && scans.length > 0
        && ( scans[scans.length - 1].status == "complete" || scans[scans.length - 1].status == "failed" )
        &&
        <Tabs.Root
          orientation="horizontal"
          className="audit-tabs"
          value={blockersTableView}
          onValueChange={(value) => setBlockersTableView(value)}
          activationMode="manual"
        >
          <div className={style["blockers-table-header"]} /* style={{ flexDirection: blockersTableView === "summary" ? "row" : "row-reverse" }} */>
            <h2>Audit Report <span className="font-normal">{blockersTableViewLabels[blockersTableView]}</span></h2>

            <Tabs.List aria-label="Audit Report View" className={style["blockers-view-selector"]}>
                {/* Summary and Recommendations only cover the latest scan */}
                <Tabs.Trigger value="summary" className={style["blockers-view-trigger"]} disabled={!!historicalScan} asChild>
                  <StyledButton variant="naked" label="Summary View" onClick={undefined}>Summary View</StyledButton>
                </Tabs.Trigger>
                <Tabs.Trigger value="detailed" className={style["blockers-view-trigger"]} asChild>
                  <StyledButton variant="naked" label="Detailed View" onClick={undefined}>Detailed View</StyledButton>
                </Tabs.Trigger>
                <Tabs.Trigger value="recommendations" className={style["blockers-view-trigger"]} disabled={!!historicalScan} asChild>
                  <StyledButton variant="naked" label="Recommendations" badge={<span className={style["new-badge"]}>New</span>} onClick={undefined}>Recommendations</StyledButton>
                </Tabs.Trigger>
              </Tabs.List>
          </div>
          <Tabs.Content value="summary">
            <BlockersTableSummary
              chartData={chartData}
              isShared={isShared}
              auditId={auditId}
              pages={pages}
              scans={scans}
            /* filterLinkHandler={setFilterAndOpenDetails} */
            />
          </Tabs.Content>
          <Tabs.Content value="detailed">
            {auditId && (
              <BlockersTable
                auditId={auditId}
                isShared={isShared}
                scans={finishedScans}
                historicalScan={historicalScan}
                onScanChange={setHistoricalScanId}
              />
            )}

          </Tabs.Content>
          <Tabs.Content value="recommendations">
            {auditId && <BlockersRecommendations auditId={auditId} isShared={isShared} />}
          </Tabs.Content>
        </Tabs.Root>
      }

    </div>
  );
};
