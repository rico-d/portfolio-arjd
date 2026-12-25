import { useState } from 'react'
import type { FormEvent } from 'react'
import Block from '@mui/icons-material/Block'
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline'
import ContentCopy from '@mui/icons-material/ContentCopy'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import EditOutlined from '@mui/icons-material/EditOutlined'
import EmailOutlined from '@mui/icons-material/EmailOutlined'
import PersonAddAlt1 from '@mui/icons-material/PersonAddAlt1'
import Search from '@mui/icons-material/Search'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Tab, Tabs,
  TextField, Typography,
} from '@mui/material'
import type {
  ActiveSubscriptionStatus, ContentDecision,
  HousingAuditEntry, HousingInvite, HousingJobRequest, HousingListing,
  HousingSnapshot, HousingUser, InviteAccess, UserRole,
} from './types'
import type { HousingAdminService } from './services/adminService'

type Section = 'overview' | 'users' | 'moderation' | 'subscriptions' | 'invites' | 'audit'
type ContentDraft =
  | { kind: 'listing'; id: string; title: string; description: string; category: HousingListing['category']; serviceArea: string }
  | { kind: 'job'; id: string; title: string; description: string; category: HousingJobRequest['category']; serviceAddress: string }

interface AdminDashboardProps {
  service: HousingAdminService
  apiMode: boolean
  currentAdminId: string
  snapshot: HousingSnapshot
  onSnapshot: (snapshot: HousingSnapshot) => void
  onOpenInvite: (token: string) => void
}

function displayDate(value: string | null) {
  if (!value) return 'No end date'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ')
}

function StatusChip({ status }: { status: string }) {
  return <Chip className="housing-status" data-status={status} label={statusLabel(status)} size="small" />
}

function actorName(id: string | null, users: HousingUser[]) {
  if (id === 'public' || id === null) return 'Public visitor'
  if (!id) return 'Unknown account'
  return users.find((user) => user.id === id)?.name ?? (id === 'system' ? 'System' : 'Unknown account')
}

export default function AdminDashboard({ service, apiMode, currentAdminId, snapshot, onSnapshot, onOpenInvite }: AdminDashboardProps) {
  const [section, setSection] = useState<Section>('overview')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [moderationKind, setModerationKind] = useState<'listing' | 'job'>('listing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState<{
    title: string
    message: string
    actionLabel: string
    requiresReason: boolean
    submit: (reason: string) => Promise<boolean>
  } | null>(null)
  const [reason, setReason] = useState('')
  const [editingUser, setEditingUser] = useState<HousingUser | null>(null)
  const [userDraft, setUserDraft] = useState({ name: '', email: '', role: 'homeowner' as UserRole })
  const [contentDraft, setContentDraft] = useState<ContentDraft | null>(null)
  const [subscriptionToWaive, setSubscriptionToWaive] = useState<string | null>(null)
  const [waiverDate, setWaiverDate] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteAccess, setInviteAccess] = useState<InviteAccess['subscription']>('standard')
  const [inviteWaiverDate, setInviteWaiverDate] = useState('')
  const [inviteExpiry, setInviteExpiry] = useState('7')
  const [createdInvite, setCreatedInvite] = useState<{ invite: HousingInvite; token: string } | null>(null)

  const perform = async (
    action: () => Promise<HousingSnapshot>,
    successMessage: string,
  ): Promise<boolean> => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      onSnapshot(await action())
      setNotice(successMessage)
      return true
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The requested change could not be completed.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const askConfirmation = (request: NonNullable<typeof confirm>) => {
    setReason('')
    setError('')
    setConfirm(request)
  }

  const submitConfirmation = async () => {
    if (!confirm || (confirm.requiresReason && !reason.trim())) return
    if (await confirm.submit(reason)) {
      setConfirm(null)
      setReason('')
    }
  }

  const openUserEditor = (user: HousingUser) => {
    setEditingUser(user)
    setUserDraft({ name: user.name, email: user.email, role: user.role })
  }

  const saveUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingUser) return
    if (await perform(() => service.updateUser(editingUser.id, userDraft), 'Account details saved.')) {
      setEditingUser(null)
    }
  }

  const openListingEditor = (listing: HousingListing) => setContentDraft({
    kind: 'listing',
    id: listing.id,
    title: listing.title,
    description: listing.description,
    category: listing.category,
    serviceArea: listing.serviceArea,
  })

  const openJobEditor = (job: HousingJobRequest) => setContentDraft({
    kind: 'job',
    id: job.id,
    title: job.title,
    description: job.description,
    category: job.category,
    serviceAddress: job.serviceAddress,
  })

  const saveContent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!contentDraft) return
    const saved = contentDraft.kind === 'listing'
      ? await perform(
        () => service.updateListing(contentDraft.id, {
          title: contentDraft.title,
          description: contentDraft.description,
          category: contentDraft.category,
          serviceArea: contentDraft.serviceArea,
        }),
        'Listing updated.',
      )
      : await perform(
        () => service.updateJobRequest(contentDraft.id, {
          title: contentDraft.title,
          description: contentDraft.description,
          category: contentDraft.category,
          serviceAddress: contentDraft.serviceAddress,
        }),
        'Job request updated.',
      )
    if (saved) setContentDraft(null)
  }

  const decideContent = (kind: 'listing' | 'job', id: string, decision: ContentDecision) => {
    const target = kind === 'listing' ? 'listing' : 'job request'
    const actionLabel = decision === 'approve' ? 'Approve' : decision === 'reject' ? 'Reject' : 'Remove'
    askConfirmation({
      title: `${actionLabel} ${target}`,
      message: `Confirm that you want to ${decision} this ${target}.`,
      actionLabel: actionLabel,
      requiresReason: decision !== 'approve',
      submit: (actionReason) => perform(
        () => kind === 'listing'
          ? service.moderateListing(id, decision, actionReason)
          : service.moderateJobRequest(id, decision, actionReason),
        `${target} ${decision === 'remove' ? 'removed' : `${decision}d`}.`,
      ),
    })
  }

  const copyInviteLink = async () => {
    if (!createdInvite) return
    const link = `${window.location.origin}/housing-admin?invite=${encodeURIComponent(createdInvite.token)}`
    try {
      await navigator.clipboard.writeText(link)
      setError('')
      setNotice(apiMode
        ? 'Invitation link copied. It expires as shown and can only be used once.'
        : 'Demo invite link copied. It is only valid in this in-memory demo session.')
    } catch {
      setError('Could not access the clipboard. Select and copy the invite link manually.')
    }
  }

  const createInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await service.createInvite({
        email: inviteEmail,
        access: {
          subscription: inviteAccess,
          waivedUntil: inviteAccess === 'waived' && inviteWaiverDate
            ? new Date(`${inviteWaiverDate}T23:59:59`).toISOString()
            : null,
        },
        expiresInDays: Number(inviteExpiry),
      })
      setCreatedInvite(result)
      setInviteEmail('')
      onSnapshot(await service.getSnapshot())
      setNotice(apiMode
        ? 'Provider invitation created. No email is configured; share the invitation link securely.'
        : 'Provider invitation created. No email is sent in demo mode.')
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'The invitation could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const filteredUsers = snapshot.users.filter((user) => {
    const matchesSearch = `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (roleFilter === 'all' || user.role === roleFilter)
  })

  const pendingListings = snapshot.listings.filter((listing) => listing.status === 'pending')
  const pendingJobs = snapshot.jobRequests.filter((job) => job.status === 'pending')
  const pendingCount = pendingListings.length + pendingJobs.length
  const activeProviders = snapshot.users.filter((user) => user.role === 'provider' && user.status === 'active').length

  return (
    <Box className="housing-dashboard">
      <Alert severity="info" className="housing-demo-banner">
        {apiMode
          ? 'MongoDB-backed mode · the server verifies admin access and saves changes.'
          : 'Fictional sample records · simulated demo admin · changes stay in this browser session only.'}
      </Alert>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
      <Paper className="housing-nav-frame" elevation={0}>
        <Tabs
          value={section}
          onChange={(_event, value: Section) => { setSection(value); setError(''); setNotice('') }}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Housing Admin sections"
          className="housing-tabs"
        >
          <Tab label="Overview" value="overview" />
          <Tab label="Users" value="users" />
          <Tab label={`Moderation${pendingCount ? ` (${pendingCount})` : ''}`} value="moderation" />
          <Tab label="Subscriptions" value="subscriptions" />
          <Tab label="Invites" value="invites" />
          <Tab label="Audit Log" value="audit" />
        </Tabs>
      </Paper>

      {section === 'overview' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>Marketplace overview</Typography>
            <Typography color="text.secondary">A quick view of the fictional Housing marketplace.</Typography>
          </Box>
          <div className="housing-metrics">
            {[
              { label: 'Total accounts', value: snapshot.users.length },
              { label: 'Active providers', value: activeProviders },
              { label: 'Pending moderation', value: pendingCount },
              { label: 'Active invitations', value: snapshot.invites.filter((invite) => invite.status === 'pending').length },
            ].map((metric) => (
              <Paper key={metric.label} className="housing-metric" elevation={0}>
                <Typography variant="overline">{metric.label}</Typography>
                <Typography component="p" variant="h3" fontWeight={700}>{metric.value}</Typography>
              </Paper>
            ))}
          </div>
          <Paper className="housing-panel" elevation={0}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
              <Box>
                <Typography component="h3" variant="h6" fontWeight={700}>Needs review</Typography>
                <Typography variant="body2" color="text.secondary">
                  Pending listings and job requests are ready for moderation.
                </Typography>
              </Box>
              <Button onClick={() => setSection('moderation')}>Open moderation</Button>
            </Stack>
            <Divider className="housing-divider" />
            {pendingCount === 0 ? <Typography color="text.secondary">Nothing is waiting for review.</Typography> : (
              <div className="housing-card-grid">
                {pendingListings.slice(0, 3).map((listing) => (
                  <Paper key={listing.id} className="housing-record-card" elevation={0}>
                    <Typography variant="overline">Listing · {listing.category}</Typography>
                    <Typography fontWeight={700}>{listing.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{listing.serviceArea}</Typography>
                    <Button size="small" onClick={() => { setModerationKind('listing'); setSection('moderation') }}>
                      Review listings
                    </Button>
                  </Paper>
                ))}
                {pendingJobs.slice(0, 3).map((job) => (
                  <Paper key={job.id} className="housing-record-card" elevation={0}>
                    <Typography variant="overline">Job request · {job.category}</Typography>
                    <Typography fontWeight={700}>{job.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{job.serviceAddress}</Typography>
                    <Button size="small" onClick={() => { setModerationKind('job'); setSection('moderation') }}>
                      Review job requests
                    </Button>
                  </Paper>
                ))}
              </div>
            )}
          </Paper>
          <Paper className="housing-panel" elevation={0}>
            <Typography component="h3" variant="h6" fontWeight={700}>Recent admin activity</Typography>
            <AuditList entries={snapshot.auditLog.slice(0, 5)} users={snapshot.users} />
          </Paper>
        </Stack>
      )}

      {section === 'users' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>User management</Typography>
            <Typography color="text.secondary">Review account roles and status, edit details, suspend, reactivate, or soft-remove accounts.</Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or email"
              label="Search users"
              size="small"
              InputProps={{ startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} /> }}
            />
            <FormControl size="small" sx={{ minWidth: 165 }}>
              <InputLabel id="housing-role-filter-label">Role</InputLabel>
              <Select labelId="housing-role-filter-label" label="Role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                <MenuItem value="all">All roles</MenuItem>
                <MenuItem value="homeowner">Homeowner</MenuItem>
                <MenuItem value="provider">Provider</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          {filteredUsers.length === 0 ? <EmptyState message="No accounts match those filters." /> : (
            <div className="housing-card-grid">
              {filteredUsers.map((user) => (
                <Paper key={user.id} className="housing-record-card" elevation={0}>
                  <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                    <Box>
                      <Typography fontWeight={700}>{user.name}</Typography>
                      <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                    </Box>
                    <StatusChip status={user.status} />
                  </Stack>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Chip label={user.role} size="small" variant="outlined" />
                    <Chip label={`Joined ${displayDate(user.createdAt)}`} size="small" variant="outlined" />
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      startIcon={<EditOutlined />}
                      disabled={busy || user.status === 'removed'}
                      onClick={() => openUserEditor(user)}
                    >
                      Edit
                    </Button>
                    {user.status === 'suspended' && (
                      <Button
                        size="small"
                        startIcon={<CheckCircleOutline />}
                        disabled={busy}
                        onClick={() => askConfirmation({
                          title: 'Reactivate account',
                          message: `Reactivate ${user.name}'s account?`,
                          actionLabel: 'Reactivate',
                          requiresReason: false,
                          submit: () => perform(() => service.activateUser(user.id), 'Account reactivated.'),
                        })}
                      >
                        Reactivate
                      </Button>
                    )}
                    {user.status === 'active' && user.id !== currentAdminId && (
                      <Button
                        size="small"
                        startIcon={<Block />}
                        disabled={busy}
                        onClick={() => askConfirmation({
                          title: 'Suspend account',
                          message: `Suspend ${user.name}'s account?`,
                          actionLabel: 'Suspend',
                          requiresReason: true,
                          submit: (actionReason) => perform(() => service.suspendUser(user.id, actionReason), 'Account suspended.'),
                        })}
                      >
                        Suspend
                      </Button>
                    )}
                    {user.status !== 'removed' && user.id !== currentAdminId && (
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteOutline />}
                        disabled={busy}
                        onClick={() => askConfirmation({
                          title: 'Remove account',
                          message: `Soft-remove ${user.name}'s account? Its records will remain available for audit history.`,
                          actionLabel: 'Remove account',
                          requiresReason: true,
                          submit: (actionReason) => perform(() => service.removeUser(user.id, actionReason), 'Account soft-removed.'),
                        })}
                      >
                        Remove
                      </Button>
                    )}
                  </Stack>
                </Paper>
              ))}
            </div>
          )}
        </Stack>
      )}

      {section === 'moderation' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>Content moderation</Typography>
            <Typography color="text.secondary">Review service listings and homeowner job requests.</Typography>
          </Box>
          <Tabs
            value={moderationKind}
            onChange={(_event, value: 'listing' | 'job') => setModerationKind(value)}
            aria-label="Moderation content type"
            className="housing-subtabs"
          >
            <Tab label={`Listings (${snapshot.listings.length})`} value="listing" />
            <Tab label={`Job requests (${snapshot.jobRequests.length})`} value="job" />
          </Tabs>
          {moderationKind === 'listing' && (
            snapshot.listings.length === 0 ? <EmptyState message="There are no listings to review." /> : (
              <div className="housing-card-grid">
                {snapshot.listings.map((listing) => (
                  <Paper key={listing.id} className="housing-record-card" elevation={0}>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Typography variant="overline">{listing.category}</Typography>
                      <StatusChip status={listing.status} />
                    </Stack>
                    <Typography fontWeight={700}>{listing.title}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {actorName(listing.providerId, snapshot.users)} · {listing.serviceArea}
                    </Typography>
                    <Typography variant="body2">{listing.description}</Typography>
                    <ModerationActions
                      disabled={busy || listing.status === 'removed'}
                      onEdit={() => openListingEditor(listing)}
                      onDecide={(decision) => decideContent('listing', listing.id, decision)}
                    />
                  </Paper>
                ))}
              </div>
            )
          )}
          {moderationKind === 'job' && (
            snapshot.jobRequests.length === 0 ? <EmptyState message="There are no job requests to review." /> : (
              <div className="housing-card-grid">
                {snapshot.jobRequests.map((job) => (
                  <Paper key={job.id} className="housing-record-card" elevation={0}>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Typography variant="overline">{job.category}</Typography>
                      <StatusChip status={job.status} />
                    </Stack>
                    <Typography fontWeight={700}>{job.title}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {job.homeownerId ? actorName(job.homeownerId, snapshot.users) : job.requesterName} · {job.serviceAddress}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">{job.requesterEmail}</Typography>
                    {job.providerId && (
                      <Typography variant="body2" color="text.secondary">
                        Assigned provider: {actorName(job.providerId, snapshot.users)}
                      </Typography>
                    )}
                    <Typography variant="body2">{job.description}</Typography>
                    <ModerationActions
                      disabled={busy || job.status === 'removed'}
                      onEdit={() => openJobEditor(job)}
                      onDecide={(decision) => decideContent('job', job.id, decision)}
                    />
                  </Paper>
                ))}
              </div>
            )
          )}
        </Stack>
      )}

      {section === 'subscriptions' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>Subscriptions & account status</Typography>
            <Typography color="text.secondary">Review provider subscription status and grant custom waivers.</Typography>
          </Box>
          {snapshot.subscriptions.length === 0 ? <EmptyState message="No provider subscriptions are available." /> : (
            <div className="housing-card-grid">
              {snapshot.subscriptions.map((subscription) => {
                const provider = snapshot.users.find((user) => user.id === subscription.providerId)
                return (
                  <Paper key={subscription.id} className="housing-record-card" elevation={0}>
                    <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                      <Box>
                        <Typography fontWeight={700}>{provider?.name ?? 'Unknown provider'}</Typography>
                        <Typography variant="body2" color="text.secondary">{provider?.email}</Typography>
                      </Box>
                      <StatusChip status={provider?.status ?? 'unknown'} />
                    </Stack>
                    <Typography variant="body2">{subscription.plan}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {subscription.status === 'waived'
                        ? `Waived by ${actorName(subscription.waivedBy ?? '', snapshot.users)} · until ${displayDate(subscription.waivedUntil)}`
                        : `Period ends ${displayDate(subscription.currentPeriodEndsAt)}`}
                    </Typography>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                      <FormControl size="small" sx={{ minWidth: 160 }}>
                        <InputLabel id={`subscription-status-${subscription.id}`}>Subscription</InputLabel>
                        <Select
                          labelId={`subscription-status-${subscription.id}`}
                          label="Subscription"
                          value={subscription.status}
                          disabled={busy}
                          onChange={(event) => {
                            if (event.target.value !== 'waived') {
                              const status = event.target.value as ActiveSubscriptionStatus
                              void perform(
                                () => service.setSubscriptionStatus(subscription.id, status),
                                'Subscription status updated.',
                              )
                            }
                          }}
                        >
                          <MenuItem value="active">Active</MenuItem>
                          <MenuItem value="trialing">Trialing</MenuItem>
                          <MenuItem value="past_due">Past due</MenuItem>
                          <MenuItem value="canceled">Canceled</MenuItem>
                          {subscription.status === 'waived' && <MenuItem value="waived">Waived</MenuItem>}
                        </Select>
                      </FormControl>
                      <Button
                        startIcon={<CheckCircleOutline />}
                        disabled={busy || provider?.status === 'removed'}
                        onClick={() => {
                          setWaiverDate('')
                          setSubscriptionToWaive(subscription.id)
                        }}
                      >
                        Grant waiver
                      </Button>
                    </Stack>
                  </Paper>
                )
              })}
            </div>
          )}
        </Stack>
      )}

      {section === 'invites' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>Invite providers</Typography>
            <Typography color="text.secondary">
              Create a one-time demo invitation with standard access or a subscription waiver.
            </Typography>
          </Box>
          <Paper className="housing-panel" elevation={0}>
            <Box component="form" onSubmit={createInvite} className="housing-invite-form">
              <TextField
                label="Provider email"
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
              />
              <FormControl>
                <InputLabel id="housing-invite-access-label">Subscription access</InputLabel>
                <Select
                  labelId="housing-invite-access-label"
                  label="Subscription access"
                  value={inviteAccess}
                  onChange={(event) => setInviteAccess(event.target.value as InviteAccess['subscription'])}
                >
                  <MenuItem value="standard">Standard subscription</MenuItem>
                  <MenuItem value="waived">Waived subscription</MenuItem>
                </Select>
              </FormControl>
              {inviteAccess === 'waived' && (
                <TextField
                  label="Waiver ends (optional)"
                  type="date"
                  value={inviteWaiverDate}
                  onChange={(event) => setInviteWaiverDate(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              )}
              <TextField
                label="Invite expires in days"
                type="number"
                required
                inputProps={{ min: 1, max: 30 }}
                value={inviteExpiry}
                onChange={(event) => setInviteExpiry(event.target.value)}
              />
              <Button type="submit" variant="contained" startIcon={<PersonAddAlt1 />} disabled={busy}>
                Create invite
              </Button>
            </Box>
            {createdInvite && (
              <Alert severity="success" className="housing-created-invite">
                <Stack spacing={1}>
                  <Typography fontWeight={700}>Invitation created for {createdInvite.invite.email}</Typography>
                  <Typography variant="body2">
                    Expires {displayDate(createdInvite.invite.expiresAt)} · {createdInvite.invite.access.subscription === 'waived' ? 'waived subscription' : 'standard subscription'}
                  </Typography>
                  <TextField
                    label="Demo invite link"
                    size="small"
                    fullWidth
                    value={`${window.location.origin}/housing-admin?invite=${encodeURIComponent(createdInvite.token)}`}
                    InputProps={{ readOnly: true }}
                  />
                  <Button
                    className="housing-created-invite__copy"
                    size="small"
                    startIcon={<ContentCopy />}
                    onClick={() => void copyInviteLink()}
                  >
                    Copy demo link
                  </Button>
                  <Button
                    className="housing-created-invite__open"
                    size="small"
                    onClick={() => onOpenInvite(createdInvite.token)}
                  >
                    Open invite in this demo
                  </Button>
                  <Typography variant="caption">
                    {apiMode
                      ? 'No email is sent. Share this single-use link with the invited provider; accepting it creates a MongoDB-backed account.'
                      : 'No email is sent. The in-memory invitation works only in this demo session and is not real authentication.'}
                  </Typography>
                </Stack>
              </Alert>
            )}
          </Paper>
          <Box>
            <Typography component="h3" variant="h6" fontWeight={700} sx={{ mb: 1 }}>Invitation history</Typography>
            {snapshot.invites.length === 0 ? <EmptyState message="No invitations have been created." /> : (
              <div className="housing-card-grid">
                {snapshot.invites.map((invite) => (
                  <Paper key={invite.id} className="housing-record-card" elevation={0}>
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Typography fontWeight={700}>{invite.email}</Typography>
                      <StatusChip status={invite.status} />
                    </Stack>
                    <Typography variant="body2">
                      {invite.access.subscription === 'waived' ? 'Subscription waived' : 'Standard subscription'}
                      {invite.access.waivedUntil ? ` · through ${displayDate(invite.access.waivedUntil)}` : ''}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">Expires {displayDate(invite.expiresAt)}</Typography>
                    {invite.status === 'pending' && new Date(invite.expiresAt).getTime() > Date.now() && (
                      <Button
                        color="error"
                        size="small"
                        disabled={busy}
                        onClick={() => askConfirmation({
                          title: 'Revoke invitation',
                          message: `Revoke the pending invitation for ${invite.email}?`,
                          actionLabel: 'Revoke invite',
                          requiresReason: false,
                          submit: () => perform(() => service.revokeInvite(invite.id), 'Invitation revoked.'),
                        })}
                      >
                        Revoke
                      </Button>
                    )}
                  </Paper>
                ))}
              </div>
            )}
          </Box>
        </Stack>
      )}

      {section === 'audit' && (
        <Stack spacing={3}>
          <Box>
            <Typography component="h2" variant="h4" fontWeight={700}>Admin audit log</Typography>
            <Typography color="text.secondary">Recorded changes made by the simulated admin.</Typography>
          </Box>
          {snapshot.auditLog.length === 0
            ? <EmptyState message="No admin activity has been recorded yet." />
            : <Paper className="housing-panel" elevation={0}><AuditList entries={snapshot.auditLog} users={snapshot.users} /></Paper>}
        </Stack>
      )}

      <Dialog open={Boolean(confirm)} onClose={() => { setConfirm(null); setReason('') }} fullWidth maxWidth="xs">
        <DialogTitle>{confirm?.title}</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: confirm?.requiresReason ? 2 : 0 }}>{confirm?.message}</Typography>
          {confirm?.requiresReason && (
            <TextField
              autoFocus
              required
              fullWidth
              label="Reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              multiline
              minRows={2}
              sx={{ mt: 1 }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setConfirm(null); setReason('') }}>Cancel</Button>
          <Button
            color={confirm?.actionLabel.toLowerCase().includes('remove') || confirm?.actionLabel.toLowerCase().includes('reject') ? 'error' : 'primary'}
            variant="contained"
            disabled={busy || (Boolean(confirm?.requiresReason) && !reason.trim())}
            onClick={() => void submitConfirmation()}
          >
            {confirm?.actionLabel}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(editingUser)} onClose={() => setEditingUser(null)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={saveUser}>
          <DialogTitle>Edit account</DialogTitle>
          <DialogContent className="housing-dialog-form">
            <TextField label="Name" required value={userDraft.name} onChange={(event) => setUserDraft({ ...userDraft, name: event.target.value })} />
            <TextField label="Email" type="email" required value={userDraft.email} onChange={(event) => setUserDraft({ ...userDraft, email: event.target.value })} />
            <FormControl>
              <InputLabel id="housing-user-role-label">Role</InputLabel>
              <Select
                labelId="housing-user-role-label"
                label="Role"
                value={userDraft.role}
                onChange={(event) => setUserDraft({ ...userDraft, role: event.target.value as UserRole })}
              >
                <MenuItem value="homeowner">Homeowner</MenuItem>
                <MenuItem value="provider">Provider</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
          </DialogContent>
          {error && <Alert severity="error" sx={{ mx: 3 }}>{error}</Alert>}
          <DialogActions>
            <Button onClick={() => setEditingUser(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={busy}>Save changes</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(contentDraft)} onClose={() => setContentDraft(null)} fullWidth maxWidth="sm">
        {contentDraft && (
          <Box component="form" onSubmit={saveContent}>
            <DialogTitle>Edit {contentDraft.kind === 'listing' ? 'listing' : 'job request'}</DialogTitle>
            <DialogContent className="housing-dialog-form">
              <TextField
                label="Title"
                required
                value={contentDraft.title}
                onChange={(event) => setContentDraft({ ...contentDraft, title: event.target.value })}
              />
              <FormControl>
                <InputLabel id="housing-category-label">Category</InputLabel>
                <Select
                  labelId="housing-category-label"
                  label="Category"
                  value={contentDraft.category}
                  onChange={(event) => setContentDraft({ ...contentDraft, category: event.target.value as HousingListing['category'] })}
                >
                  <MenuItem value="snow removal">Snow removal</MenuItem>
                  <MenuItem value="landscaping">Landscaping</MenuItem>
                </Select>
              </FormControl>
              <TextField
                label="Description"
                required
                multiline
                minRows={3}
                value={contentDraft.description}
                onChange={(event) => setContentDraft({ ...contentDraft, description: event.target.value })}
              />
              {contentDraft.kind === 'listing' ? (
                <TextField
                  label="Service area"
                  required
                  value={contentDraft.serviceArea}
                  onChange={(event) => setContentDraft({ ...contentDraft, serviceArea: event.target.value })}
                />
              ) : (
                <TextField
                  label="Service address"
                  required
                  value={contentDraft.serviceAddress}
                  onChange={(event) => setContentDraft({ ...contentDraft, serviceAddress: event.target.value })}
                />
              )}
            </DialogContent>
            {error && <Alert severity="error" sx={{ mx: 3 }}>{error}</Alert>}
            <DialogActions>
              <Button onClick={() => setContentDraft(null)}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={busy}>Save changes</Button>
            </DialogActions>
          </Box>
        )}
      </Dialog>

      <Dialog open={subscriptionToWaive !== null} onClose={() => setSubscriptionToWaive(null)} fullWidth maxWidth="xs">
        <DialogTitle>Grant subscription waiver</DialogTitle>
        <DialogContent className="housing-dialog-form">
          <Typography variant="body2" color="text.secondary">
            The waiver will record the demo admin who granted it. Leave the end date blank for no scheduled end.
          </Typography>
          <TextField
            label="Waiver ends (optional)"
            type="date"
            value={waiverDate}
            onChange={(event) => setWaiverDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSubscriptionToWaive(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={async () => {
              if (!subscriptionToWaive) return
              const endDate = waiverDate ? new Date(`${waiverDate}T23:59:59`).toISOString() : null
              if (await perform(() => service.waiveSubscription(subscriptionToWaive, endDate), 'Subscription waiver granted.')) {
                setSubscriptionToWaive(null)
              }
            }}
          >
            Grant waiver
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

function ModerationActions({
  disabled,
  onEdit,
  onDecide,
}: {
  disabled: boolean
  onEdit: () => void
  onDecide: (decision: ContentDecision) => void
}) {
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap>
      <Button size="small" startIcon={<EditOutlined />} disabled={disabled} onClick={onEdit}>Edit</Button>
      <Button size="small" startIcon={<CheckCircleOutline />} disabled={disabled} onClick={() => onDecide('approve')}>Approve</Button>
      <Button size="small" color="warning" disabled={disabled} onClick={() => onDecide('reject')}>Reject</Button>
      <Button size="small" color="error" startIcon={<DeleteOutline />} disabled={disabled} onClick={() => onDecide('remove')}>Remove</Button>
    </Stack>
  )
}

function AuditList({ entries, users }: { entries: HousingAuditEntry[]; users: HousingUser[] }) {
  return (
    <Stack divider={<Divider flexItem />} className="housing-audit-list">
      {entries.map((entry) => (
        <Box key={entry.id} className="housing-audit-entry">
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={0.5}>
            <Typography fontWeight={700}>{entry.details}</Typography>
            <Typography variant="body2" color="text.secondary">{displayDate(entry.createdAt)}</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {actorName(entry.actorId, users)} · {entry.entityType} · {entry.entityId}
          </Typography>
          {entry.reason && <Typography variant="body2">Reason: {entry.reason}</Typography>}
        </Box>
      ))}
    </Stack>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <Paper className="housing-empty-state" elevation={0}>
      <EmailOutlined />
      <Typography>{message}</Typography>
    </Paper>
  )
}
