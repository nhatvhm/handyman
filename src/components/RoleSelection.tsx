import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { Button, Container, Typography, Box, Card, CardMedia, CardContent, useMediaQuery, useTheme } from '@mui/material';
import { useTranslation } from 'react-i18next'; // import i18n
import apiClient from '../services/ApiClient';

const RoleSelection: React.FC = () => {
  const { t } = useTranslation(); // Hook i18n
  const { user, setUser } = useUser();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<'CUSTOMER' | 'HANDYMAN' | null>(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const handleRoleSelection = async () => {
    if (!selectedRole || !user?.uid) return;

    try {
      await apiClient.post('/api/user/update', {
        uid: user.uid,
        role: selectedRole,
        username: user.username,
        location: user.location,
      }, 
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      setUser({ ...user, role: selectedRole });

      if (selectedRole === 'HANDYMAN') {
        navigate('/user-professions');
      } else {
        navigate('/');
      }
    } catch (err) {
      console.error(t('errorSettingRole'), err);
    }
  };

  return (
    <Container
      sx={{
        py: 4,
        textAlign: 'center',
        minHeight: '15vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Typography variant="h4" gutterBottom sx={{ color: '#333', fontWeight: 'bold', mb: 4 }}>
        {t('roleQuestion')} {/* "Are you a Customer or a Handyman?" */}
      </Typography>

      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          width: '100%',
          maxWidth: { xs: 300, sm: 600 },
          mx: 'auto',
        }}
      >
        <Card
          sx={{
            width: '100%',
            cursor: 'pointer',
            transition: 'transform 0.3s, box-shadow 0.3s',
            '&:hover': { transform: 'scale(1.05)', boxShadow: 6 },
            borderRadius: 2,
            backgroundColor: selectedRole === 'CUSTOMER' ? '#e0f7fa' : '#fff',
            maxWidth: 300,
          }}
          onClick={() => setSelectedRole('CUSTOMER')}
        >
          <CardMedia
            component="img"
            height={isMobile ? 150 : 200}
            image="/images/CUSTOMER.png"
            alt={t('customer')}
            sx={{ objectFit: 'contain' }}
          />
          <CardContent>
            <Typography variant="h6" align="center" sx={{ color: '#1976d2' }}>
              {t('customer')}
            </Typography>
          </CardContent>
        </Card>

        <Card
          sx={{
            width: '100%',
            cursor: 'pointer',
            transition: 'transform 0.3s, box-shadow 0.3s',
            '&:hover': { transform: 'scale(1.05)', boxShadow: 6 },
            borderRadius: 2,
            backgroundColor: selectedRole === 'HANDYMAN' ? '#e0f7fa' : '#fff',
            maxWidth: 300,
          }}
          onClick={() => setSelectedRole('HANDYMAN')}
        >
          <CardMedia
            component="img"
            height={isMobile ? 150 : 200}
            image="/images/HANDYMAN.png"
            alt={t('handyman')}
            sx={{ objectFit: 'contain' }}
          />
          <CardContent>
            <Typography variant="h6" align="center" sx={{ color: '#1976d2' }}>
              {t('handyman')}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      <Button
        variant="contained"
        color="primary"
        onClick={handleRoleSelection}
        disabled={!selectedRole}
        sx={{
          mt: 4,
          px: 4,
          py: 1.5,
          fontSize: '1.1rem',
          borderRadius: 20,
          width: { xs: '80%', sm: 'auto' },
          maxWidth: 300,
        }}
      >
        {t('chooseRole')}
      </Button>
    </Container>
  );
};

export default RoleSelection;