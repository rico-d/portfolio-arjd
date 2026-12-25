import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Container,
  Avatar,
  Chip,
  Grid,
  IconButton,
  Divider,
  Stack,
  Paper,
  Menu,
  MenuItem,
} from '@mui/material'
import {
  GitHub,
  LinkedIn,
  Email,
  Work,
  Person,
  People,
  OpenInNew,
  ShoppingCart,
  AccountBalance,
  Description,
  SwapHoriz,
  Menu as MenuIcon,
} from '@mui/icons-material'
import Bio from '../components/Bio'

const portfolioSamples = [
  {
    id: 'worker-management',
    title: 'Worker Management System',
    description: 'A full CRUD application built with React, Node.js, Express, and MongoDB. Manage workers with sorting, filtering, pagination, and real-time updates.',
    icon: 'People',
    tags: ['Table', 'CRUD', 'REST API', 'MongoDB'],
    route: '/tables',
    buttonLabel: 'Open Sample',
  },
  {
    id: 'ecommerce',
    title: 'Full-Stack E-Commerce Platform',
    description: 'Product catalog with shopping cart, checkout system, customer order tracking dashboard, and comprehensive admin panel for managing inventory, orders, and deliveries.',
    icon: 'ShoppingCart',
    tags: ['User Roles', 'Role-Based Access', 'Complex Data Modeling', 'CRUD', 'REST API', 'MongoDB', 'Redux'],
    route: '/ecommerce',
    buttonLabel: 'Open E-Commerce Platform',
  },
  {
    id: 'loans',
    title: 'Loan Origination & Approval',
    description: 'A banking-style workflow demo for creating applications, document verification, underwriting, maker-checker approvals, risk screening, disbursement, and audit history.',
    icon: 'AccountBalance',
    tags: ['Fintech', 'Role-Based Workflow', 'Maker-Checker', 'DTI Risk', 'Audit Trail', 'REST API'],
    route: '/loans',
    buttonLabel: 'Open Loan Platform',
  },
  {
    id: 'ledger-bridge',
    title: 'Ledger Bridge Migration Demo',
    description: 'A front-end demo of moving sample accounts, customers, and invoices from LegacyBooks to CloudLedger, with field mapping, validation, migration progress, and simulated reconciliation.',
    icon: 'SwapHoriz',
    tags: ['Accounting', 'Data Migration', 'Field Mapping', 'Reconciliation', 'Demo'],
    route: '/migration-tool',
    buttonLabel: 'Open Ledger Bridge',
  },
]

export default function Home() {
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState<HTMLElement | null>(null)

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const iconMap: { [key: string]: React.ReactNode } = {
    People: <People sx={{ fontSize: 48, color: '#1565c0' }} />,
    ShoppingCart: <ShoppingCart sx={{ fontSize: 48, color: '#1565c0' }} />,
    AccountBalance: <AccountBalance sx={{ fontSize: 48, color: '#1565c0' }} />,
    SwapHoriz: <SwapHoriz sx={{ fontSize: 48, color: '#1565c0' }} />,
  }

  return (
    <Box sx={{ bgcolor: '#0a0a0a', minHeight: '100vh', color: '#fff' }}>

      {/* Navbar */}
      <AppBar position="sticky" sx={{ bgcolor: '#111', boxShadow: 'none', borderBottom: '1px solid #222' }}>
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Typography variant="h6" fontWeight={700} sx={{ color: '#90caf9' }}>
            Rico.dev
          </Typography>
          <Stack direction="row" spacing={1} sx={{ display: { xs: 'none', md: 'flex' } }}>
            {['about', 'bio', 'portfolio', 'contact'].map((section) => (
              <Button key={section} sx={{ color: '#ccc', textTransform: 'capitalize' }}
                onClick={() => scrollTo(section)}>
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </Button>
            ))}
            <Button
              sx={{ color: '#90caf9', textTransform: 'capitalize', fontWeight: 700 }}
              onClick={() => navigate('/tables')}
            >
              Tables
            </Button>
            <Button
              sx={{ color: '#90caf9', textTransform: 'capitalize', fontWeight: 700 }}
              onClick={() => navigate('/ecommerce')}
            >
              E-Commerce
            </Button>
            <Button
              sx={{ color: '#90caf9', textTransform: 'capitalize', fontWeight: 700 }}
              onClick={() => navigate('/loans')}
            >
              Loans
            </Button>
            <Button
              aria-current={location.pathname === '/document-intake' ? 'page' : undefined}
              sx={{ color: '#90caf9', textTransform: 'capitalize', fontWeight: 700 }}
              onClick={() => navigate('/document-intake')}
            >
              Document Intake
            </Button>
            <Button
              aria-current={location.pathname === '/migration-tool' ? 'page' : undefined}
              sx={{ color: '#90caf9', textTransform: 'capitalize', fontWeight: 700 }}
              onClick={() => navigate('/migration-tool')}
            >
              Ledger Bridge
            </Button>
          </Stack>
          <IconButton
            aria-label="Open navigation menu"
            aria-controls={mobileMenuAnchor ? 'home-navigation-menu' : undefined}
            aria-expanded={mobileMenuAnchor ? 'true' : undefined}
            aria-haspopup="true"
            onClick={(event) => setMobileMenuAnchor(event.currentTarget)}
            sx={{ display: { xs: 'inline-flex', md: 'none' }, color: '#90caf9' }}
          >
            <MenuIcon />
          </IconButton>
          <Menu
            id="home-navigation-menu"
            anchorEl={mobileMenuAnchor}
            open={Boolean(mobileMenuAnchor)}
            onClose={() => setMobileMenuAnchor(null)}
            PaperProps={{ sx: { bgcolor: '#111', border: '1px solid #282828', color: '#fff' } }}
          >
            {['about', 'bio', 'portfolio', 'contact'].map((section) => (
              <MenuItem key={section} onClick={() => { setMobileMenuAnchor(null); scrollTo(section) }}>
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </MenuItem>
            ))}
            <MenuItem onClick={() => { setMobileMenuAnchor(null); navigate('/tables') }}>Tables</MenuItem>
            <MenuItem onClick={() => { setMobileMenuAnchor(null); navigate('/ecommerce') }}>E-Commerce</MenuItem>
            <MenuItem onClick={() => { setMobileMenuAnchor(null); navigate('/loans') }}>Loans</MenuItem>
            <MenuItem
              aria-current={location.pathname === '/document-intake' ? 'page' : undefined}
              selected={location.pathname === '/document-intake'}
              onClick={() => { setMobileMenuAnchor(null); navigate('/document-intake') }}
            >
              Document Intake
            </MenuItem>
            <MenuItem
              aria-current={location.pathname === '/migration-tool' ? 'page' : undefined}
              selected={location.pathname === '/migration-tool'}
              onClick={() => { setMobileMenuAnchor(null); navigate('/migration-tool') }}
            >
              Ledger Bridge
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Hero / Profile */}
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          background: 'linear-gradient(135deg, #0a0a0a 60%, #0d1b2a 100%)',
        }}
      >
        <Container maxWidth="xl" sx={{ px: { xs: 3, lg: 8 } }}>
          <Grid container spacing={6} alignItems="center" justifyContent="center">
            <Grid size={{ xs: 12, lg: 'auto' }} sx={{ display: 'flex', justifyContent: 'center' }}>
              <Avatar
                sx={{
                  width: { xs: 140, lg: 180 },
                  height: { xs: 140, lg: 180 },
                  bgcolor: '#1565c0',
                  fontSize: { xs: 56, lg: 72 },
                  border: '4px solid #90caf9',
                  boxShadow: '0 0 32px #1565c088',
                }}
              >
                R
              </Avatar>
            </Grid>
            <Grid size={{ xs: 12, lg: 'grow' }}>
              <Stack spacing={3} alignItems={{ xs: 'center', lg: 'flex-start' }} textAlign={{ xs: 'center', lg: 'left' }}>
                <Box>
                  <Typography variant="h3" fontWeight={800} gutterBottom sx={{ fontSize: { xs: '2rem', md: '2.5rem', xl: '3.5rem' } }}>
                    Hi, I'm <Box component="span" sx={{ color: '#90caf9' }}>Rico</Box>
                  </Typography>
                  <Typography variant="h5" sx={{ color: '#aaa', fontSize: { xs: '1.1rem', xl: '1.5rem' } }} gutterBottom>
                    Full-Stack Developer
                  </Typography>
                  <Typography variant="body1" sx={{ color: '#888', maxWidth: 560, mt: 1, fontSize: { xl: '1.1rem' } }}>
                    I build clean, performant, and user-friendly web applications.
                    Passionate about modern technologies and great user experiences.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={2}>
                  <IconButton href="https://github.com/rico-d" target="_blank" sx={{ color: '#fff', border: '1px solid #333' }}>
                    <GitHub />
                  </IconButton>
                  <IconButton href="https://www.linkedin.com/in/alberto-rico-desalisa-4a154a84/" target="_blank" sx={{ color: '#0a66c2', border: '1px solid #333' }}>
                    <LinkedIn />
                  </IconButton>
                  <IconButton href="mailto:ricodesalisa@gmail.com" sx={{ color: '#ea4335', border: '1px solid #333' }}>
                    <Email />
                  </IconButton>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Button variant="contained" startIcon={<Work />} sx={{ bgcolor: '#1565c0', borderRadius: 2, px: 4 }}
                    onClick={() => scrollTo('portfolio')}>
                    View Portfolio
                  </Button>
                  <Button variant="contained" startIcon={<Person />} sx={{ bgcolor: '#1565c0', borderRadius: 2, px: 4 }}
                    onClick={() => scrollTo('bio')}>
                    View Bio
                  </Button>
                  <Button variant="outlined" startIcon={<Email />} sx={{ borderColor: '#444', color: '#ccc', borderRadius: 2, px: 4 }}
                    onClick={() => scrollTo('contact')}>
                    Contact Me
                  </Button>
                </Stack>
              </Stack>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* About */}
      <Box id="about" sx={{ py: 10, bgcolor: '#111' }}>
        <Container maxWidth="xl" sx={{ px: { xs: 3, lg: 8 } }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={4}>
            <Person sx={{ color: '#90caf9' }} />
            <Typography variant="h4" fontWeight={700}>About Me</Typography>
          </Stack>
          <Divider sx={{ borderColor: '#222', mb: 4 }} />
          <Grid container spacing={4} alignItems="center">
            <Grid size={{ xs: 12, md: 7, xl: 8 }}>
              <Typography variant="body1" sx={{ color: '#bbb', lineHeight: 1.9, fontSize: { xl: '1.1rem' } }}>
                I'm a passionate full-stack developer with experience building modern web applications.
                I enjoy turning complex problems into simple, beautiful, and intuitive designs.
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 5, xl: 4 }}>
              <Stack spacing={2}>
                {[

                  { label: 'Name', value: 'Rico' },
                  { label: 'Role', value: 'Full-Stack Developer' },
                  { label: 'Location', value: 'Pasig City, Philippines' },
                  { label: 'Email', value: 'ricodesalisa@gmail.com' },
                ].map(({ label, value }) => (
                  <Paper key={label} sx={{ p: 2, bgcolor: '#1a1a1a', border: '1px solid #222', borderRadius: 2 }}>
                    <Typography variant="caption" sx={{ color: '#90caf9' }}>{label}</Typography>
                    <Typography variant="body1" sx={{ color: '#fff' }}>{value}</Typography>
                  </Paper>
                ))}
              </Stack>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Bio / CV */}
      <Box id="bio">
        <Bio />
      </Box>
   

      {/* Portfolio Samples */}
      <Box id="portfolio" sx={{ py: 10, bgcolor: '#0a0a0a' }}>
        <Container maxWidth="xl" sx={{ px: { xs: 3, lg: 8 } }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={4}>
            <Work sx={{ color: '#90caf9' }} />
            <Typography variant="h4" fontWeight={700}>Portfolio Samples</Typography>
          </Stack>
          <Divider sx={{ borderColor: '#222', mb: 4 }} />
          <Grid container spacing={4}>
            {portfolioSamples.map((sample) => (
              <Grid key={sample.id} size={{ xs: 12, md: 6, lg: 4 }}>
                <Paper sx={{ p: 4, bgcolor: '#1a1a1a', border: '1px solid #222', borderRadius: 3, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ mb: 2, alignSelf: 'center' }}>
                    {iconMap[sample.icon]}
                  </Box>
                  <Typography variant="h6" fontWeight={700} gutterBottom color="#90caf9">
                    {sample.title}
                  </Typography>
                  <Typography variant="body1" sx={{ color: '#999', mb: 3, flex: 1 }}>
                    {sample.description}
                  </Typography>
                  {sample.tags.length > 0 && (
                    <Stack direction="row" spacing={1} justifyContent="center" mb={3} flexWrap="wrap" useFlexGap>
                      {sample.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" sx={{ bgcolor: '#0d1b2a', color: '#90caf9', border: '1px solid #1565c0' }} />
                      ))}
                    </Stack>
                  )}
                  <Button
                    variant="contained"
                    size="large"
                    endIcon={<OpenInNew />}
                    onClick={() => navigate(sample.route)}
                    sx={{
                      bgcolor: '#1565c0',
                      textTransform: 'none',
                      borderRadius: 2,
                      px: 5,
                      py: 1.5,
                      fontSize: 16,
                      fontWeight: 600,
                      '&:hover': { bgcolor: '#1976d2' },
                    }}
                  >
                    {sample.buttonLabel}
                  </Button>
                </Paper>
              </Grid>
            ))}
            <Grid size={{ xs: 12, md: 6, lg: 4 }}>
              <Paper
                role="link"
                tabIndex={0}
                aria-label="Open Document Intake"
                onClick={() => navigate('/document-intake')}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    navigate('/document-intake')
                  }
                }}
                sx={{
                  p: 4,
                  bgcolor: '#1a1a1a',
                  border: '1px solid #222',
                  borderRadius: 3,
                  textAlign: 'center',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  transition: 'border-color 150ms ease, transform 150ms ease',
                  '&:hover': { borderColor: '#1565c0', transform: 'translateY(-2px)' },
                  '&:focus-visible': { outline: '3px solid #90caf9', outlineOffset: 3 },
                }}
              >
                <Box sx={{ mb: 2, alignSelf: 'center' }}>
                  <Description sx={{ fontSize: 48, color: '#1565c0' }} />
                </Box>
                <Typography variant="h6" fontWeight={700} gutterBottom color="#90caf9">
                  Document Intake
                </Typography>
                <Typography variant="body1" sx={{ color: '#999', mb: 3, flex: 1 }}>
                  AI-assisted extraction and mismatch checks for loan documents, with human review.
                </Typography>
                <Stack direction="row" spacing={1} justifyContent="center" mb={1} flexWrap="wrap" useFlexGap>
                  {['React', 'Node.js', 'MongoDB', 'AI'].map((tag) => (
                    <Chip key={tag} label={tag} size="small" sx={{ bgcolor: '#0d1b2a', color: '#90caf9', border: '1px solid #1565c0' }} />
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Contact */}
      <Box id="contact" sx={{ py: 10, bgcolor: '#111' }}>
        <Container maxWidth="md" sx={{ px: { xs: 3 } }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={4}>
            <Email sx={{ color: '#90caf9' }} />
            <Typography variant="h4" fontWeight={700}>Contact</Typography>
          </Stack>
          <Divider sx={{ borderColor: '#222', mb: 4 }} />
          <Paper sx={{ p: 4, bgcolor: '#1a1a1a', border: '1px solid #222', borderRadius: 3, textAlign: 'center' }}>
            <Typography variant="body1" sx={{ color: '#aaa', mb: 3 }}>
              I'm currently open to new opportunities. Whether you have a question or just want to say hi, feel free to reach out!
            </Typography>
            <Stack direction="row" spacing={2} justifyContent="center">
              <Button
                variant="contained"
                startIcon={<Email />}
                href="mailto:ricodesalisa@gmail.com"
                sx={{ bgcolor: '#1565c0', borderRadius: 2, px: 4, textTransform: 'none' }}
              >
                Send Email
              </Button>
              <Button
                variant="outlined"
                startIcon={<LinkedIn />}
                href="https://www.linkedin.com/in/alberto-rico-desalisa-4a154a84/"
                target="_blank"
                sx={{ borderColor: '#0a66c2', color: '#0a66c2', borderRadius: 2, px: 4, textTransform: 'none' }}
              >
                LinkedIn
              </Button>
            </Stack>
          </Paper>
        </Container>
      </Box>

      {/* Footer */}
      <Box sx={{ py: 3, bgcolor: '#111', borderTop: '1px solid #222', textAlign: 'center' }}>
        <Typography variant="body2" sx={{ color: '#555' }}>
          © {new Date().getFullYear()} Rico. Built with React + TypeScript + Material UI.
        </Typography>
      </Box>

    </Box>
  )
}
