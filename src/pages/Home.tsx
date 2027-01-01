import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Accordion,
  AccordionDetails,
  AccordionSummary,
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
  OpenInNew,
  ExpandMore,
  Menu as MenuIcon,
} from '@mui/icons-material'
import Bio from '../components/Bio'

interface PortfolioSample {
  id: string
  title: string
  description: string
  tags: string[]
  route: string
  buttonLabel: string
  image: string
  design?: string
}

const portfolioSamples: PortfolioSample[] = [
  {
    id: 'worker-management',
    title: 'Worker Management System',
    description: 'A full CRUD application built with React, Node.js, Express, and MongoDB. Manage workers with sorting, filtering, pagination, and real-time updates.',
    tags: ['Table', 'CRUD', 'REST API', 'MongoDB'],
    route: '/tables',
    buttonLabel: 'Open Sample',
    image: '/screenshots/worker-management.png',
  },
  {
    id: 'ecommerce',
    title: 'Full-Stack E-Commerce Platform',
    description: 'Product catalog with shopping cart, checkout system, customer order tracking dashboard, and comprehensive admin panel for managing inventory, orders, and deliveries.',
    tags: ['User Roles', 'Role-Based Access', 'Complex Data Modeling', 'CRUD', 'REST API', 'MongoDB', 'Redux'],
    route: '/ecommerce',
    buttonLabel: 'Open E-Commerce Platform',
    image: '/screenshots/ecommerce.png',
  },
  {
    id: 'loans',
    title: 'Loan Origination & Approval',
    description: 'A banking-style workflow demo for creating applications, document verification, underwriting, maker-checker approvals, risk screening, disbursement, and audit history.',
    tags: ['Fintech', 'Role-Based Workflow', 'Maker-Checker', 'DTI Risk', 'Audit Trail', 'REST API'],
    route: '/loans',
    buttonLabel: 'Open Loan Platform',
    image: '/screenshots/new-loan-application.png',
  },
  {
    id: 'document-intake',
    title: 'Document Intake',
    description: 'Review extracted fields, source evidence, and saved reports in a standalone document workspace.',
    tags: ['React', 'Node.js', 'MongoDB', 'OCR'],
    route: '/document-intake',
    buttonLabel: 'Open Document Intake',
    image: '/screenshots/document-intake-1440x1080.png',
  },
  {
    id: 'ledger-bridge',
    title: 'Ledger Bridge Migration Demo',
    description: 'A front-end demo of moving sample accounts, customers, and invoices from LegacyBooks to CloudLedger, with field mapping, validation, migration progress, and simulated reconciliation.',
    tags: ['Accounting', 'Data Migration', 'Field Mapping', 'Reconciliation', 'Demo'],
    route: '/migration-tool',
    buttonLabel: 'Open Ledger Bridge',
    image: '/screenshots/migration-tool-1440x1080.png',
  },
  {
    id: 'housing-admin',
    title: 'Housing Admin Dashboard',
    description: 'A snow removal and landscaping marketplace with public service requests, provider subscriptions, invitations, and admin moderation.',
    tags: ['React', 'TypeScript', 'Node.js', 'MongoDB', 'RBAC', 'Moderation'],
    route: '/housing-admin',
    buttonLabel: 'Open Housing Marketplace',
    image: '/screenshots/housing-admin-1440x1080.png',
    design: 'Charcoal header, framed dark navigation, wide hero with a translucent caption, and a warm taupe ground inspired by classic real estate templates.',
  },
  {
    id: 'math-tutor',
    title: 'Math Tutor',
    description: 'An adaptive math learning demo with student and teacher workspaces, using fictional sample data.',
    tags: ['Education', 'Adaptive Learning', 'Student and Teacher Roles', 'Demo'],
    route: '/math-tutor',
    buttonLabel: 'Open Math Tutor',
    image: '/screenshots/math-tutor-1440x1080.png',
  },
  {
    id: 'ricos-hotel',
    title: "Rico's Hotel",
    description: 'A Filipino-inspired hotel website and direct-booking demo with fictional Philippine rooms, dining, events and Manila-time policies.',
    tags: ['Hospitality', 'Booking Website', 'PHP', 'Filipino Design', 'Demo'],
    route: '/ricos-hotel',
    buttonLabel: "Open Rico's Hotel",
    image: '/screenshots/ricos-hotel-1440x1080.png',
  },
  {
    id: 'omorson',
    title: 'Omorson Industrial Corporation',
    description: 'Corporate website concept for an EPC company',
    tags: ['React', 'TypeScript', 'Accessible UI', 'SCSS'],
    route: '/omorson',
    buttonLabel: 'Open Omorson',
    image: '/screenshots/omorson-1440x1080.png',
  },
]

const navigationSections = [
  { id: 'about', label: 'About' },
  { id: 'bio', label: 'Bio' },
  { id: 'contact', label: 'Contact' },
]

export default function Home() {
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState<HTMLElement | null>(null)
  const [portfolioMenuAnchor, setPortfolioMenuAnchor] = useState<HTMLElement | null>(null)

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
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
            {navigationSections.map((section) => (
              <Button
                key={section.id}
                sx={{ color: '#ccc', textTransform: 'none' }}
                onClick={() => scrollTo(section.id)}
              >
                {section.label}
              </Button>
            ))}
            <Button
              id="portfolio-sample-menu-button"
              aria-controls={portfolioMenuAnchor ? 'portfolio-sample-menu' : undefined}
              aria-expanded={portfolioMenuAnchor ? 'true' : undefined}
              aria-haspopup="menu"
              endIcon={<ExpandMore />}
              sx={{ color: '#90caf9', textTransform: 'none', fontWeight: 700 }}
              onClick={(event) => setPortfolioMenuAnchor(event.currentTarget)}
            >
              Portfolio Sample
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
            {navigationSections.map((section) => (
              <MenuItem
                key={section.id}
                onClick={() => { setMobileMenuAnchor(null); scrollTo(section.id) }}
              >
                {section.label}
              </MenuItem>
            ))}
            <MenuItem
              disabled
              sx={{
                '&.Mui-disabled': { opacity: 1, color: '#90caf9', fontWeight: 700 },
              }}
            >
              Portfolio Sample
            </MenuItem>
            {portfolioSamples.map((sample) => (
              <MenuItem
                key={sample.id}
                aria-current={location.pathname === sample.route ? 'page' : undefined}
                selected={location.pathname === sample.route}
                sx={{ pl: 4 }}
                onClick={() => {
                  setMobileMenuAnchor(null)
                  navigate(sample.route)
                }}
              >
                {sample.title}
              </MenuItem>
            ))}
          </Menu>
          <Menu
            id="portfolio-sample-menu"
            anchorEl={portfolioMenuAnchor}
            open={Boolean(portfolioMenuAnchor)}
            onClose={() => setPortfolioMenuAnchor(null)}
            MenuListProps={{ 'aria-labelledby': 'portfolio-sample-menu-button' }}
            PaperProps={{ sx: { bgcolor: '#111', border: '1px solid #282828', color: '#fff' } }}
          >
            {portfolioSamples.map((sample) => (
              <MenuItem
                key={sample.id}
                aria-current={location.pathname === sample.route ? 'page' : undefined}
                selected={location.pathname === sample.route}
                onClick={() => {
                  setPortfolioMenuAnchor(null)
                  navigate(sample.route)
                }}
              >
                {sample.title}
              </MenuItem>
            ))}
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
      <Box id="about" sx={{ py: { xs: 4, md: 5 }, bgcolor: '#111' }}>
        <Container maxWidth="xl" sx={{ px: { xs: 3, lg: 8 } }}>
          <Accordion
            disableGutters
            elevation={0}
            sx={{
              bgcolor: 'transparent',
              color: 'inherit',
              '&:before': { display: 'none' },
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMore sx={{ color: '#90caf9' }} />}
              aria-controls="about-me-content"
              id="about-me-header"
              sx={{ px: 0, '&.Mui-expanded': { minHeight: 48 } }}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <Person sx={{ color: '#90caf9' }} />
                <Typography variant="h4" fontWeight={700}>About Me</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails id="about-me-content" sx={{ px: 0, pt: 0 }}>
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
            </AccordionDetails>
          </Accordion>
        </Container>
      </Box>

      {/* Bio / CV */}
      <Bio />

      {/* Portfolio Samples */}
      <Box
        id="portfolio"
        component="section"
        aria-labelledby="portfolio-samples-heading"
        sx={{ py: 10, bgcolor: '#0a0a0a' }}
      >
        <Container maxWidth="xl" sx={{ px: { xs: 3, lg: 8 } }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={4}>
            <Work sx={{ color: '#90caf9' }} />
            <Typography id="portfolio-samples-heading" variant="h4" fontWeight={700}>
              Portfolio Samples
            </Typography>
          </Stack>
          <Divider sx={{ borderColor: '#222', mb: 4 }} />
          {portfolioSamples.map((sample, index) => (
            <Box
              key={sample.id}
              id={sample.id === 'housing-admin' ? 'housing' : undefined}
              component="article"
              sx={{ mb: index === portfolioSamples.length - 1 ? 0 : 4 }}
            >
              <Paper
                sx={{
                  p: { xs: 3, md: 5 },
                  bgcolor: '#1a1a1a',
                  border: '1px solid #282828',
                  borderRadius: 3,
                  overflow: 'hidden',
                }}
              >
                <Grid container spacing={4} alignItems="center">
                  <Grid size={{ xs: 12, md: 7 }}>
                    <Typography variant="h5" fontWeight={800} sx={{ color: '#90caf9', mb: 1 }}>
                      {sample.title}
                    </Typography>
                    <Typography variant="body1" sx={{ color: '#bbb', mb: 2, lineHeight: 1.8 }}>
                      {sample.description}
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: sample.design ? 3 : 4 }}>
                      {sample.tags.map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          sx={{ bgcolor: '#0d1b2a', color: '#90caf9', border: '1px solid #1565c0' }}
                        />
                      ))}
                    </Stack>
                    {sample.design && (
                      <Box sx={{ mb: 3 }}>
                        <Typography variant="subtitle2" sx={{ color: '#fff', mb: 0.5 }}>
                          Design
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#999' }}>
                          {sample.design}
                        </Typography>
                      </Box>
                    )}
                    <Button
                      variant="contained"
                      endIcon={<OpenInNew />}
                      onClick={() => navigate(sample.route)}
                      sx={{ bgcolor: '#1565c0', textTransform: 'none', borderRadius: 2, px: 4, py: 1.25 }}
                    >
                      {sample.buttonLabel}
                    </Button>
                  </Grid>
                  <Grid size={{ xs: 12, md: 5 }}>
                    <Box
                      component="img"
                      src={sample.image}
                      alt={`${sample.title} screenshot`}
                      loading="lazy"
                      sx={{
                        display: 'block',
                        width: '100%',
                        aspectRatio: '4 / 3',
                        objectFit: 'contain',
                        bgcolor: '#080808',
                        borderRadius: 2,
                        border: '1px solid #171717',
                        boxShadow: '0 18px 38px rgba(0,0,0,.45)',
                      }}
                    />
                  </Grid>
                </Grid>
              </Paper>
            </Box>
          ))}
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
