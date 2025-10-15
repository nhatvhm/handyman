import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import apiClient from '../services/ApiClient';
import { useTranslation } from 'react-i18next';

const availableProfessions = [
  { key: 'electricianHandyman', label: 'jobs.electricianHandyman' },
  { key: 'plumbing', label: 'jobs.plumbing' },
  { key: 'computerTechnician', label: 'jobs.computerTechnician' },
  { key: 'refrigeration', label: 'jobs.refrigeration' },
  { key: 'locksmith', label: 'jobs.locksmith' },
  { key: 'rollingDoor', label: 'jobs.rollingDoor' },
];

const UserProfessions: React.FC = () => {
  const { user, setUser } = useUser();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [selected, setSelected] = useState<string[]>([]);
  const [experience, setExperience] = useState<Record<string, number>>({});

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

  const handleExperienceChange = (key: string, years: number) => {
    setExperience({
      ...experience,
      [key]: years,
    });
  };

  const handleSubmit = async () => {
    if (!user?.uid) return;
    try {
      await apiClient.post('/api/user/update-profile', {
        uid: user.uid,
        professions: selected,
        experience,
      },
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      setUser({ ...user, professions: selected, experience });
      navigate('/');
    } catch (err) {
      console.error('Error updating profile:', err);
    }
  };

  const handleBack = () => {
    if (user) {
        setUser({ ...user , role: null});
    }
    navigate('/role-selection');
  };

  return (
    <div className="main-content professions-container">
      <h2 className="professions-title">{t('update_professions.title')}</h2>

      <div className="professions-list">
        {availableProfessions.map((p) => (
          <div
            key={p.key}
            className={`profession-item profession-${p.key}`}
          >
            <label className="profession-label">
              <input
                type="checkbox"
                checked={selected.includes(p.key)}
                onChange={() => toggleProfession(p.key)}
              />
              {t(p.label)}
            </label>

            {selected.includes(p.key) && (
              <div className="experience-fields">
                <label className="experience-label">
                  {t('update_professions.years_experience')}:
                  <input
                    type="number"
                    min={0}
                    value={experience[p.key] || 0}
                    onChange={(e) =>
                      handleExperienceChange(p.key, Number(e.target.value))
                    }
                    className="experience-input"
                  />
                </label>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="professions-actions">
        <button onClick={handleBack} className="btn-back">
          {t('common.back')}
        </button>
        <button
          onClick={handleSubmit}
          disabled={
            selected.length === 0 ||
            selected.some((key) => !experience[key] || experience[key] <= 0)
          }
          className="btn-submit"
        >
          {t('common.save_continue')}
        </button>
      </div>
    </div>
  );
};

export default UserProfessions;