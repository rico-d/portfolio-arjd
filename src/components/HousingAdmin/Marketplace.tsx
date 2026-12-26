import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Alert, Box, Button, Card, CardActions, CardContent, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import type { HousingMarketplaceListing, PublicHousingRequestInput } from './types'
import type { HousingAdminService } from './services/adminService'

interface MarketplaceProps {
  service: HousingAdminService
}

const emptyRequest: Omit<PublicHousingRequestInput, 'listingId'> = {
  name: '',
  email: '',
  serviceAddress: '',
  description: '',
}

export default function Marketplace({ service }: MarketplaceProps) {
  const [listings, setListings] = useState<HousingMarketplaceListing[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [selectedListing, setSelectedListing] = useState<HousingMarketplaceListing | null>(null)
  const [request, setRequest] = useState(emptyRequest)
  const [submitting, setSubmitting] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let current = true
    setLoading(true)
    setLoadError('')
    void service.getPublicListings()
      .then((result) => {
        if (current) setListings(result)
      })
      .catch((error: unknown) => {
        if (current) setLoadError(error instanceof Error ? error.message : 'Service listings could not be loaded.')
      })
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => { current = false }
  }, [service])

  const visibleListings = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return listings.filter((listing) => {
      const matchesCategory = category === 'all' || listing.category === category
      const searchContent = `${listing.title} ${listing.description} ${listing.serviceArea} ${listing.providerName}`.toLowerCase()
      return matchesCategory && (!normalizedSearch || searchContent.includes(normalizedSearch))
    })
  }, [category, listings, search])

  const openRequest = (listing: HousingMarketplaceListing) => {
    setSelectedListing(listing)
    setRequest(emptyRequest)
    setRequestError('')
    setNotice('')
  }

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedListing) return
    setSubmitting(true)
    setRequestError('')
    try {
      await service.createPublicRequest({ ...request, listingId: selectedListing.id })
      setNotice(`Your request for ${selectedListing.title} was submitted. The provider can follow up using the contact details you provided.`)
      setSelectedListing(null)
      setRequest(emptyRequest)
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Your service request could not be submitted.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Box className="housing-marketplace">
      <Stack spacing={1} className="housing-marketplace__intro">
        <Typography component="h2" variant="h4" fontWeight={700}>Find a local service</Typography>
        <Typography color="text.secondary">
          Browse every approved snow removal and landscaping listing before choosing a provider.
          Homeowners can browse and request service without an account or subscription.
        </Typography>
        <Alert severity="info">
          Provider subscriptions do not limit what homeowners can view. Compare the full available
          listing details before sending a request.
        </Alert>
      </Stack>

      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
      {loadError && <Alert severity="error">{loadError}</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} className="housing-marketplace__filters">
        <TextField
          label="Search services or areas"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          fullWidth
        />
        <TextField
          select
          label="Service category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          sx={{ minWidth: { sm: 220 } }}
        >
          <MenuItem value="all">All services</MenuItem>
          <MenuItem value="snow removal">Snow removal</MenuItem>
          <MenuItem value="landscaping">Landscaping</MenuItem>
        </TextField>
      </Stack>

      {loading ? (
        <Box className="housing-empty-state" role="status">
          <CircularProgress size={24} />
          <Typography>Loading available services…</Typography>
        </Box>
      ) : !loadError && visibleListings.length === 0 ? (
        <Box className="housing-empty-state">
          <Typography>
            {listings.length ? 'No available listings match those filters.' : 'There are no approved service listings yet.'}
          </Typography>
        </Box>
      ) : (
        <div className="housing-marketplace__grid">
          {visibleListings.map((listing) => (
            <Card key={listing.id} className="housing-marketplace__card" elevation={0}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                  <Chip label={listing.category} size="small" className="housing-marketplace__category" />
                  <Typography variant="body2" color="text.secondary">{listing.serviceArea}</Typography>
                </Stack>
                <Typography component="h3" variant="h6" fontWeight={700} sx={{ mt: 2 }}>
                  {listing.title}
                </Typography>
                <Typography variant="body2" className="housing-marketplace__provider">
                  Offered by {listing.providerName}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>{listing.description}</Typography>
              </CardContent>
              <CardActions>
                <Button onClick={() => openRequest(listing)} variant="contained" fullWidth>
                  Request {listing.title}
                </Button>
              </CardActions>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        className="housing-marketplace-dialog"
        open={Boolean(selectedListing)}
        onClose={() => !submitting && setSelectedListing(null)}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={submitRequest}>
          <DialogTitle>Request service</DialogTitle>
          <DialogContent className="housing-marketplace-dialog__content">
            <Typography color="text.secondary">
              {selectedListing?.title} · {selectedListing?.serviceArea} · offered by {selectedListing?.providerName}
            </Typography>
            <Typography variant="body2">{selectedListing?.description}</Typography>
            {requestError && <Alert severity="error">{requestError}</Alert>}
            <TextField
              label="Your name"
              required
              autoComplete="name"
              inputProps={{ maxLength: 120 }}
              value={request.name}
              onChange={(event) => setRequest({ ...request, name: event.target.value })}
            />
            <TextField
              label="Email"
              type="email"
              required
              autoComplete="email"
              inputProps={{ maxLength: 254 }}
              value={request.email}
              onChange={(event) => setRequest({ ...request, email: event.target.value })}
            />
            <TextField
              label="Service address or area"
              required
              autoComplete="street-address"
              inputProps={{ maxLength: 240 }}
              value={request.serviceAddress}
              onChange={(event) => setRequest({ ...request, serviceAddress: event.target.value })}
            />
            <TextField
              label="What do you need?"
              required
              multiline
              minRows={3}
              inputProps={{ maxLength: 2000 }}
              value={request.description}
              onChange={(event) => setRequest({ ...request, description: event.target.value })}
            />
            <Typography variant="caption" color="text.secondary">
              Your contact details are shared with the marketplace administrators so they can coordinate your request.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelectedListing(null)} disabled={submitting}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Sending…' : 'Send service request'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  )
}
