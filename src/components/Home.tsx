import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { Grid, Card, CardMedia, CardContent, Typography, Container } from '@mui/material';
import { useTranslation } from 'react-i18next';

const jobs = [
    { key: 'electricianHandyman', img: '/images/electricianHandyman.png' },
    { key: 'plumbing', img: '/images/plumbing.png' },
    { key: 'computerTechnician', img: '/images/computerTechnician.png' },
    { key: 'locksmith', img: '/images/locksmith.png' },
    { key: 'rollingDoor', img: '/images/rollingDoor.png' },
    { key: 'refrigeration', img: '/images/refrigeration.png' },
];

const Home: React.FC = () => {
  const { user } = useUser();
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Container sx={{ py: 4 }}>
      <Typography
        variant="h6"
        gutterBottom
        align="center"
        sx={{ whiteSpace: 'pre-line' }}
      >
        {user
          ? `${t('welcome')} ${user.username}!\n${t('servicesAvailable')}`
          : t('titleHome')}
      </Typography>
      <Grid container spacing={3} justifyContent="center">
        {jobs.map((job, index) => (
          <Grid item xs={12} sm={6} lg={4} key={index}>
            <Card
              sx={{ 
                cursor: 'pointer', 
                border: '1px solid', 
                borderColor: 'primary.light',
                borderRadius: 2,
                transition: 'box-shadow 0.3s', 
                '&:hover': { boxShadow: 6 } 
              }}
              onClick={() => navigate(`/map/${job.key}`)}
            >
              <CardMedia
                component="img"
                height="200"
                image={job.img}
                alt={t(`jobs.${job.key}`)}
                sx={{
                  width: 200,         
                  height: 'auto',     
                  objectFit: 'contain', 
                  mx: 'auto',        
                  my: 2
                }}
              />
              <CardContent>
                <Typography variant="h6" align="center" gutterBottom>
                  {t(`jobs.${job.key}`)}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Container>
  );
};

export default Home;