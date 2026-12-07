import { useNavigate } from "react-router-dom"
import * as Tabs from "@radix-ui/react-tabs";
import { useUser, useAccessRequests } from "../queries"
import { InvitesTable, RequestsTable, NotificationPip, UsersTable, CoBrandingInput, LlmSettingsInput, LoginSettingsInput, SystemStats, AuditTagsAdmin } from "../components"
import { SkeletonAccount } from "#src/components/Skeleton.tsx"
import style from "./Account.module.scss";
import { Card } from "#src/components/Card.tsx";
import { StyledButton } from "#src/components/StyledButton.tsx";
import { pendingRequestsLabel } from "#src/utils/pendingRequestsLabel.ts";

export const Account = () => {
    const { data: user, isLoading } = useUser();
    const isAdmin = user?.type === 'admin';
    const { data: accessRequests } = useAccessRequests({ enabled: isAdmin });
    const pendingRequestCount = accessRequests?.length ?? 0;
    const navigate = useNavigate();

    return <div className={style.Account}>
        <h1 className="initial-focus-element">Account</h1>
        {isLoading ? (
            <SkeletonAccount />
        ) : user ? (
            // Manual activation, as on the Audit Report's view tabs: moving
            // focus (arrow keys, or VoiceOver's cursor) only moves between
            // tabs, and Enter, Space or a click opens one. Opening a tab on
            // focus switched panels with every step VoiceOver took along the
            // list, which left it on the last tab (Statistics).
            <Tabs.Root defaultValue="account" className={style.adminTabs} activationMode="manual">
                <Tabs.List aria-label="Account settings" className={style.tabList}>
                    <Tabs.Trigger value="account" className={style.tabTrigger}>Account</Tabs.Trigger>
                    {isAdmin && <Tabs.Trigger value="users" className={style.tabTrigger}>Users</Tabs.Trigger>}
                    {isAdmin && <Tabs.Trigger value="invites" className={style.tabTrigger}>Invites</Tabs.Trigger>}
                    {isAdmin && <Tabs.Trigger value="requests" className={style.tabTrigger}>Requests<NotificationPip count={pendingRequestCount} label={pendingRequestsLabel} /></Tabs.Trigger>}
                    {isAdmin && <Tabs.Trigger value="tags" className={style.tabTrigger}>Tags</Tabs.Trigger>}
                    {isAdmin && <Tabs.Trigger value="system" className={style.tabTrigger}>System</Tabs.Trigger>}
                    {isAdmin && <Tabs.Trigger value="statistics" className={style.tabTrigger}>Statistics</Tabs.Trigger>}
                </Tabs.List>
                <Tabs.Content value="account">
                    <div className="cards-50">
                        <Card variant="light">
                                <h2>Account Information</h2>
                                <p><strong>Name:</strong> {user.name}</p>
                                <p><strong>Email:</strong> {user.email}</p>
                                <p><strong>Role:</strong> {user.type ? user.type.charAt(0).toUpperCase() + user.type.slice(1) : 'Member'}</p>
                            <StyledButton label="Logout" variant="light" onClick={() => navigate("/logout")} />
                        </Card>
                    </div>
                </Tabs.Content>
                {isAdmin && (
                    <>
                        <Tabs.Content value="users">
                            <Card variant="light"><UsersTable /></Card>
                        </Tabs.Content>
                        <Tabs.Content value="invites">
                            <Card variant="light"><InvitesTable /></Card>
                        </Tabs.Content>
                        <Tabs.Content value="requests">
                            <Card variant="light"><RequestsTable /></Card>
                        </Tabs.Content>
                        <Tabs.Content value="tags">
                            <Card variant="light"><AuditTagsAdmin /></Card>
                        </Tabs.Content>
                        <Tabs.Content value="system">
                            <div className="cards-50">
                                <Card variant="light"><CoBrandingInput /></Card>
                                <Card variant="light"><LlmSettingsInput /></Card>
                                {import.meta.env.VITE_SSO_ENABLED && <Card variant="light"><LoginSettingsInput /></Card>}
                            </div>
                        </Tabs.Content>
                        <Tabs.Content value="statistics">
                            <Card variant="light"><SystemStats /></Card>
                        </Tabs.Content>
                    </>
                )}
            </Tabs.Root>
        ) : null}
    </div>
}