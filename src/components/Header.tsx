import React, { useState } from 'react';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MenuIcon from '@mui/icons-material/Menu';
import Box from '@mui/material/Box';
import { useTranslation } from 'react-i18next';
import { useUser } from '../context/UserContext';
import { AccountCircle, Wallet } from '@mui/icons-material';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';

type Props = {
  onMenuClick: () => void;
  onSignIn: () => void;
};

export default function Header({ onMenuClick, onSignIn }: Props) {
  const { t } = useTranslation();
  const { user, authenticateForPayment } = useUser();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  return (
    <AppBar position="static" color="primary" sx={{ backgroundColor: '#1976d2' }}>
      <Toolbar>
        <IconButton edge="start" color="inherit" aria-label="menu" onClick={onMenuClick} sx={{ mr: 0 }}>
          <MenuIcon />
        </IconButton>

        <Box sx={{ flex: 1 }} />

        {/*If not login */}
        {!user?.username ? (
          <Tooltip title={t('loginPi')}>
            <IconButton color="inherit" onClick={onSignIn} size="large" sx={{ mr: 0 }}>
              {/* Keep icon login */}
              <AccountCircle />
            </IconButton>
          </Tooltip>
        ) : (
          <>
            {/* Display username instead of icon */}
            <Button
              color="inherit"
              onClick={handleMenuOpen}
              sx={{ textTransform: 'none', fontWeight: 'bold' }}
            >
              {user.username}
            </Button>

            {!user?.scopes?.includes("payments") && (
              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              >
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    authenticateForPayment();
                  }}
                >
                  <Wallet sx={{ mr: 1 }} /> {t('payWithPi')}
                </MenuItem>
              </Menu>
            )}
          </>
        )}
      </Toolbar>
    </AppBar>
  );
}