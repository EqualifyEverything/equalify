import { ReactNode, useEffect, useRef, useState } from "react";
import styles from "./AuditHeader.module.scss";
import { Link, useNavigate } from "react-router-dom";
import { StyledButton } from "./StyledButton";
import { FaPen, FaTrash, FaClipboard } from "react-icons/fa";
import { GrPowerCycle } from "react-icons/gr";
import { createLog } from "#src/utils/createLog.ts";
import { useGlobalStore } from "../utils";
import * as API from "aws-amplify/api";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { SkeletonAuditHeader } from "./Skeleton";
import { ShareModal } from "./ShareModal";
import { AuditTagInput } from "./AuditTagInput";
import { AuditTagList } from "./AuditTagList";
import { AuditTag, tagsFromAssignments } from "../queries";

interface AuditHeaderProps extends React.PropsWithChildren {
  isShared: boolean;
  isQuickScan?: boolean;
  queryClient: QueryClient;
  audit: any;
  auditId: string | undefined;
  scans?: any[];
}

export const AuditHeader = ({
  isShared,
  isQuickScan,
  queryClient,
  audit,
  auditId,
  scans,
}: AuditHeaderProps) => {
  const navigate = useNavigate();
  const { setAnnounceMessage } = useGlobalStore();
  const [isScanning, setIsScanning] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  // The Share button, so focus can go back to it when the share modal closes.
  // Taken from the click rather than document.activeElement: Safari doesn't
  // focus a button on mouse click, so that would be the page instead.
  const shareButtonRef = useRef<HTMLButtonElement | null>(null);
  // Local copy so chips update immediately while setAuditTags is in flight
  const [tags, setTags] = useState<AuditTag[]>([]);
  useEffect(() => {
    setTags(tagsFromAssignments(audit?.tag_assignments));
  }, [audit]);

  const sharedPath = location.pathname
    .replace("/audits/", "/shared/")
    .replace("/quick-scans/", "/shared/");
  const shareUrl = window.location.origin + sharedPath;
  const deleteAudit = async () => {
    if (confirm(`Are you sure you want to delete this audit?`)) {
      setIsDeleting(true);
      try {
        const response = await (
          await API.post({
            apiName: "auth",
            path: "/deleteAudit",
            options: { body: { id: auditId! } },
          }).response
        ).body.json();
        //console.log(response);
        // The Audits screen keeps a copy of every page of its list it has
        // shown lately. Drop them all, so the list loads fresh, without this
        // audit, rather than refetching each one here.
        queryClient.removeQueries({ queryKey: ["audits"] });
        // aria & logging
        setAnnounceMessage(`Deleted audit ${audit.name}.`, "success");
        await createLog(`Deleted audit ${audit.name}.`, auditId);

        navigate(isQuickScan ? "/quick-scans" : "/audits");
      } finally {
        setIsDeleting(false);
      }
      return;
    }
  };
  const rescanAudit = async () => {
    if (confirm(`Are you sure you want to re-scan this audit?`)) {
      setIsScanning(true);
      try {
        const response = await (
          await API.post({
            apiName: "auth",
            path: "/rescanAudit",
            options: { body: { id: auditId! } },
          }).response
        ).body.json();
        //console.log(response);
        // Marks the Audits screen's remembered pages out of date; it reloads
        // the one it shows when it next opens
        queryClient.invalidateQueries({ queryKey: ["audits"] });
        await queryClient.refetchQueries({ queryKey: ["scans", auditId] });
        // aria & logging
        setAnnounceMessage(`Scanning audit ${audit.name}...`);
      } finally {
        setIsScanning(false);
      }
      return;
    }
  };

  // Check if there's an active scan (not complete or failed)
  const hasActiveScan = scans && scans.length > 0 &&
    scans[scans.length - 1].status !== "complete" &&
    scans[scans.length - 1].status !== "failed";

  const renameAudit = async () => {
    const newName = prompt(
      `What would you like to rename this audit to?`,
      audit?.name
    );
    if (newName) {
      setIsRenaming(true);
      try {
        const response = await (
          await API.post({
            apiName: "auth",
            path: "/updateAudit",
            options: { body: { id: auditId!, name: newName } },
          }).response
        ).body.json();
        //console.log(response);
        await queryClient.refetchQueries({ queryKey: ["audit", auditId] });
        // aria & logging
        setAnnounceMessage(`Audit ${audit.name} renamed to ${newName}`, "success");
      } finally {
        setIsRenaming(false);
      }
      return;
    }
  };

  const updateTags = async (newTags: AuditTag[]) => {
    const previousTags = tags;
    setTags(newTags);
    try {
      const response = (await (
        await API.post({
          apiName: "auth",
          path: "/setAuditTags",
          options: { body: { auditId: auditId!, tagIds: newTags.map((tag) => tag.id) } },
        }).response
      ).body.json()) as { status: string; message?: string };
      if (response?.status !== "success") {
        throw new Error(response?.message);
      }
      await queryClient.refetchQueries({ queryKey: ["audit", auditId] });
      queryClient.invalidateQueries({ queryKey: ["audits"] });
      queryClient.invalidateQueries({ queryKey: ["auditTags"] });
    } catch (err) {
      console.error("Failed to update tags:", err);
      setTags(previousTags);
      setAnnounceMessage(`Unable to update tags for ${audit.name}.`, "error");
    }
  };

  // Show skeleton while audit is loading
  if (!audit) {
    return <SkeletonAuditHeader />;
  }

  return (
    <>
    <ShareModal
      open={shareModalOpen}
      onOpenChange={setShareModalOpen}
      shareUrl={shareUrl}
      onCloseAutoFocus={(e) => {
        e.preventDefault();
        shareButtonRef.current?.focus();
      }}
    />
    <div className={styles.AuditHeader}>

      <div className={styles["inner"]}>
        <div className={styles["header-l"]}>
          <h1 className="initial-focus-element">
            <span className={styles["audit-name-label"]}>Audit</span> {audit?.name}
          </h1>
          {!isShared && (
            <div className={styles["buttons-l"]}>
              <StyledButton
                onClick={renameAudit}
                label="Rename Audit"
                icon={<FaPen />}
                showLabel={false}
                loading={isRenaming}
                disabled={isRenaming || isDeleting}
              />
              <StyledButton
                onClick={deleteAudit}
                label="Delete Audit"
                icon={<FaTrash />}
                showLabel={false}
                loading={isDeleting}
                disabled={isRenaming || isDeleting}
              />
            </div>
          )}
        </div>

        <div className={styles["buttons-r"]}>
          {!isShared && !isQuickScan && (
            <StyledButton
              onClick={rescanAudit}
              label={hasActiveScan ? "Scanning..." : "Scan Now"}
              icon={<GrPowerCycle />}
              variant="dark"
              loading={isScanning || hasActiveScan}
              loadingText="Scanning..."
              disabled={hasActiveScan}
              className="audit-main-button"
            //title={hasActiveScan ? "A scan is already in progress" : undefined}
            />
          )}
          <StyledButton
            onClick={(e) => {
              shareButtonRef.current = e?.currentTarget ?? null;
              setShareModalOpen(true);
            }}
            label="Share"
            className="audit-main-button"
            icon={<FaClipboard />}
          />
        </div>
      </div>
      {!isQuickScan && (isShared ? (
        <AuditTagList tags={tags} className={styles["tags"]} />
      ) : (
        <div className={styles["tags"] + " " + styles["tags-edit"]}>
          <AuditTagInput inputId="auditTags" value={tags} onChange={updateTags} />
        </div>
      ))}
    </div>
    </>
  );
};
