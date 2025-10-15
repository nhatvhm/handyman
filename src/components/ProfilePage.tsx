import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import apiClient from '../services/ApiClient';
import { useTranslation } from 'react-i18next';
import { Box, Typography, Button, TextField, Slider } from '@mui/material';

// Hard-coded available professions
const availableProfessions = [
  { key: 'electricianHandyman', label: 'jobs.electricianHandyman' },
  { key: 'plumbing', label: 'jobs.plumbing' },
  { key: 'computerTechnician', label: 'jobs.computerTechnician' },
  { key: 'refrigeration', label: 'jobs.refrigeration' },
  { key: 'locksmith', label: 'jobs.locksmith' },
  { key: 'rollingDoor', label: 'jobs.rollingDoor' },
];

const ProfilePage: React.FC = () => {
  const { handymanId } = useParams<{ handymanId: string }>();
  const { t } = useTranslation();
  const { user, setUser } = useUser();

  const [selected, setSelected] = useState<string[]>([]);
  const [experience, setExperience] = useState<Record<string, number>>({});
  const [searchRadius, setSearchRadius] = useState<number>(100); // default 100 km
  const [loading, setLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const isHandyman = user?.role?.includes('HANDYMAN');
  const isCustomer = user?.role?.includes('CUSTOMER');

  // Only show page if user is HANDYMAN or CUSTOMER
  if (!isHandyman && !isCustomer) {
    return <div className="profile-page main-content">No profile settings available</div>;
  }

  // Determine which ID to fetch: either param or current user UID
  const idToFetch = handymanId || (isHandyman ? user?.uid : undefined);

  // Load professions and experience from backend
  useEffect(() => {
    if (!idToFetch) return;

    apiClient.get(`/api/user/${idToFetch}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      })
      .then(res => {
        const data = res.data;
        // Ensure selected is always an array
        setSelected(Array.isArray(data.professions) ? data.professions : []);
        // Ensure experience is always an object
        setExperience(typeof data.experience === 'object' && data.experience !== null ? data.experience : {});
      })
      .catch(err => console.error('Failed to fetch handyman data:', err));
  }, [idToFetch]);

  // Load customer search radius if applicable
  useEffect(() => {
    if (isCustomer && user) {
      setSearchRadius(user.searchRadius || 100);
    }
  }, [user, isCustomer]);

  // Check if any changes have been made to enable the update button
  useEffect(() => {
    let professionsChanged = false;
    let experienceChanged = false;
    let radiusChanged = false;

    if (isHandyman) {
      professionsChanged = JSON.stringify(selected) !== JSON.stringify(Array.isArray(user?.professions) ? user?.professions : []);
      experienceChanged = JSON.stringify(experience) !== JSON.stringify(typeof user?.experience === 'object' && user?.experience !== null ? user?.experience : {});
    }
    if (isCustomer) {
      radiusChanged = searchRadius !== (user?.searchRadius || 100);
    }

    setHasChanges(professionsChanged || experienceChanged || radiusChanged);
  }, [selected, experience, searchRadius, user, isHandyman, isCustomer]);

  // Toggle profession selection
  const toggleProfession = (key: string) => {
    if (selected.includes(key)) {
      setSelected(selected.filter((k) => k !== key));
      const copy = { ...experience };
      delete copy[key];
      setExperience(copy);
    } else {
      setSelected([...selected, key]);
      setExperience({ ...experience, [key]: 0 });
    }
  };

  // Change experience value
  const handleExperienceChange = (key: string, years: number) => {
    setExperience({ ...experience, [key]: years });
  };

  // Change search radius value
  const handleRadiusChange = (event: any, newValue: number | number[]) => {
    setSearchRadius(newValue as number);
  };

  const valueLabelFormat = (value: number) => `${value} km`;

  const marks = [
    { value: 0, label: '0' },
    { value: 100, label: '100' },
    { value: 300, label: '300' },
    { value: 600, label: '600' },
    { value: 900, label: '900' },
  ];

  // Update user profile
  const handleUpdate = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const updateData: any = { uid: user.uid };
      if (isHandyman) {
        updateData.professions = selected;
        updateData.experience = experience;
      }
      if (isCustomer) {
        updateData.searchRadius = searchRadius;
      }
      await apiClient.post('/api/user/update-profile', updateData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      setUser({
        ...user,
        ...(isHandyman ? { professions: selected, experience } : {}),
        ...(isCustomer ? { searchRadius } : {}),
      });
      setHasChanges(false);
    } catch (err) {
      console.error('Error updating profile:', err);
    }
    setLoading(false);
  };

  // Render HANDYMAN UI
  const renderHandymanContent = () => (
    <>
      <Typography variant="subtitle1" gutterBottom>
        {/* Show "Update Professions" only if changes are made */}
        {hasChanges ? t('update_professions.title') : t('update_professions.user_professions')}
      </Typography>

      <Box sx={{ mt: 3 }}>
        <Box className="professions-list">
          {availableProfessions.map((p) => (
            <Box
              key={p.key}
              sx={{ mb: 2, p: 2, border: '1px solid #ddd', borderRadius: 2 }}
            >
              <label className="profession-label">
                <input
                  type="checkbox"
                  checked={selected.includes(p.key)}
                  onChange={() => toggleProfession(p.key)}
                />{' '}
                {t(p.label)}
              </label>

              {/* TextField for experience should be outside of label for mobile */}
              {selected.includes(p.key) && (
                <Box sx={{ mt: 1 }}>
                  <TextField
                    type="number"
                    label={t('update_professions.years_experience')}
                    value={experience[p.key] ?? 0}
                    onChange={(e) => handleExperienceChange(p.key, Number(e.target.value))}
                    inputProps={{ 
                      min: 0, 
                      inputMode: 'numeric', 
                      pattern: '[0-9]*',
                      style: { fontSize: '16px' } // Prevent iOS zoom
                    }}
                    InputProps={{
                      style: { fontSize: '16px' } // Ensure no zoom on iOS
                    }}
                    size="small"
                    fullWidth
                  />
                </Box>
              )}
            </Box>
          ))}
        </Box>

        {/* Show update button only if changes are detected */}
        {hasChanges && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleUpdate}
              disabled={
                loading ||
                !Array.isArray(selected) ||
                selected.some((k) => experience[k] === undefined || experience[k] <= 0)
              }
            >
              {loading ? t('common.saving') : t('common.update')}
            </Button>
          </Box>
        )}
      </Box>
    </>
  );

  // Update search radius for user settings
  const handleRadiusChangeCommitted = async (event: any, newValue: number | number[]) => {
    const finalValue = newValue as number;
    if (!user?.uid) return;
    try {
      const updateData: any = {
        uid: user.uid,
        searchRadius: finalValue
      };
      console.log("Update in handle radius: ", updateData);
      await apiClient.post('/api/user/update-profile', updateData, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      // Update searchRadius into context
      setUser({
        ...user,
        searchRadius: finalValue,
      });
    } catch (err) {
      console.error('Failed to save searchRadius:', err);
    }
  };

  // Render CUSTOMER UI
  const renderCustomerContent = () => (
    <>
      <Typography variant="subtitle1" gutterBottom>
        {t('customerSettings')}
      </Typography>

      <Box sx={{ mt: 3 }}>
        <div className="search-radius-section">
          {/* Change label to Typography to avoid any label-related touch issues */}
          <Typography variant="body2" gutterBottom>
            {t('searchRadiusKm')} ({searchRadius} km)
          </Typography>
          <Box sx={{ touchAction: 'manipulation' }}> {/* Ensure touch action for iOS */}
            <Slider
              value={searchRadius}
              onChange={handleRadiusChange}
              onChangeCommitted={handleRadiusChangeCommitted}
              min={0}
              max={900}
              step={1}
              valueLabelDisplay="auto"
              valueLabelFormat={valueLabelFormat}
              marks={marks}
              aria-label={t('searchRadiusSliderAria', { defaultValue: 'Search radius slider' })}
              sx={{
                width: '100%',
                color: 'primary.main',
                '& .MuiSlider-track': { borderRadius: 2 },
                '& .MuiSlider-rail': { opacity: 0.3 },
                '& .MuiSlider-thumb': { 
                  '&:hover': { boxShadow: '0 0 10px rgba(0, 0, 0, 0.3)' },
                  touchAction: 'manipulation' // Explicit touch action
                },
                touchAction: 'manipulation' // For the whole slider
              }}
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {t('filterHandymanWithinRadius')}
          </Typography>
        </div>

        {/* No update button for CUSTOMER */}
      </Box>
    </>
  );

  return (
    <div className="profile-page main-content">
      {isHandyman && renderHandymanContent()}
      {isCustomer && renderCustomerContent()}
    </div>
  );
};

export default ProfilePage;