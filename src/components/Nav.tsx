import React, { useState, useEffect } from 'react';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import { useTranslation } from 'react-i18next';
import { useUser } from '../context/UserContext';
import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import PhoneIcon from '@mui/icons-material/Phone';
import Box from '@mui/material/Box';
import Collapse from '@mui/material/Collapse';
import TranslateIcon from '@mui/icons-material/Translate';
import CheckIcon from '@mui/icons-material/Check'; // Import CheckIcon
import Link from '@mui/material/Link';

type Props = {
  open: boolean;
  onClose: (key?: string) => void;
};

export default function Nav({ open, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { user, signOut } = useUser();

  const [langOpen, setLangOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState<string>(i18n.language || 'en'); // Default to 'en' if undefined

  const items: { key: string; label: string }[] = [];

  if (user) {
    items.push({ key: 'profile', label: t('nav.profile') });

    /*
    if (user.role === 'HANDYMAN') {
      items.push({ key: 'my-jobs', label: t('nav.myJobs') });
    }
    */

    items.push({ key: 'logout', label: t('nav.logout') });
  }

  // Set default language to 'en' on mount if not set
  useEffect(() => {
    if (!i18n.language) {
      i18n.changeLanguage('en');
    }
  }, []); // Empty dependency array: run only once on mount

  const handleLogout = async () => {
    await signOut();
    onClose('home');
  };

  const handleLangChange = (lang: string) => {
    i18n.changeLanguage(lang);
    setSelectedLang(lang);
    setLangOpen(false);
    onClose(); // Close drawer after selection
  };

  return (
    <Drawer
      open={open}
      onClose={() => onClose()}
      sx={{
        '& .MuiDrawer-paper': {
          width: 250,
          backgroundColor: '#fff',
        },
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <List>
          {/* Change Language with expand */}
          <ListItem disablePadding>
            <ListItemButton onClick={() => setLangOpen(!langOpen)}>
              <ListItemIcon>
                <TranslateIcon />
              </ListItemIcon>
              <ListItemText primary={t('nav.changeLanguage')} />
            </ListItemButton>
          </ListItem>
          <Collapse in={langOpen} timeout="auto" unmountOnExit>
            <List component="div" disablePadding>
              {/* English */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('en')}>
                <ListItemText primary="English" />
                {selectedLang === 'en' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>
              {/* Vietnamese */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('vi')}>
                <ListItemText primary="Tiếng Việt" />
                {selectedLang === 'vi' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>
              {/* Chinese */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('zh')}>
                <ListItemText primary="中文 (Chinese)" />
                {selectedLang === 'zh' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* Hindi */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('hi')}>
                <ListItemText primary="हिन्दी (Hindi)" />
                {selectedLang === 'hi' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* Spanish */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('es')}>
                <ListItemText primary="Español (Spanish)" />
                {selectedLang === 'es' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* French */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('fr')}>
                <ListItemText primary="Français (French)" />
                {selectedLang === 'fr' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* Korean */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('ko')}>
                <ListItemText primary="한국어 (Korean)" />
                {selectedLang === 'ko' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* Portuguese */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('pt')}>
                <ListItemText primary="Português (Portuguese)" />
                {selectedLang === 'pt' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>

              {/* Russian */}
              <ListItemButton sx={{ pl: 4 }} onClick={() => handleLangChange('ru')}>
                <ListItemText primary="Русский (Russian)" />
                {selectedLang === 'ru' && (
                  <ListItemIcon sx={{ minWidth: '0', color: 'green' }}>
                    <CheckIcon />
                  </ListItemIcon>
                )}
              </ListItemButton>
            </List>
          </Collapse>

          {items.map((i) => (
            <ListItem key={i.key} disablePadding>
              <ListItemButton onClick={() => (i.key === 'logout' ? handleLogout() : onClose(i.key))}>
                <ListItemText primary={i.label} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>

        <Box sx={{ flexGrow: 1 }} />

        <Divider />
        <List>
          <ListItem disablePadding>
            <ListItemButton>
              <ListItemIcon>
                <PhoneIcon />
              </ListItemIcon>
              <ListItemText primary="+84 903 595 049" />
            </ListItemButton>
          </ListItem>

          <ListItem disablePadding>
            <ListItemButton>
              <ListItemText
                primary={
                  <>
                    <Link href="https://tranthi.vn/privacy.html" target="_blank" rel="noopener noreferrer">
                      PRIVACY
                    </Link>
                    {" | "}
                    <Link href="https://tranthi.vn/tos.html" target="_blank" rel="noopener noreferrer">
                      TOS
                    </Link>
                  </>
                }
                sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}
              />
            </ListItemButton>
          </ListItem>
        </List>
      </Box>
    </Drawer>
  );
}