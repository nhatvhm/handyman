import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../services/ApiClient';
import { Box, Typography, TextField, CircularProgress } from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { useTranslation } from 'react-i18next';
import { createPayment } from '../services/PiPayment';
import { useUser } from '../context/UserContext';
import { toast } from 'react-toastify';

interface BookingFormProps {
  piSdkReady: boolean;
}

const BookingForm: React.FC<BookingFormProps> = ({ piSdkReady }) => {
  const { handymanId } = useParams<{ handymanId: string }>();
  const navigate = useNavigate();
  const { setCurrentPayment, user } = useUser();
  const [price, setPrice] = useState<string>('');
  const [date, setDate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [handymanName, setHandymanName] = useState('');
  const [description, setDescription] = useState('');
  const { t } = useTranslation();

  useEffect(() => {
    if (!handymanId) return;

    const fetchHandyman = async () => {
      try {
        const response = await apiClient.get(`/api/handyman/${handymanId}`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        setHandymanName(response.data.username || '');
      } catch (err) {
        console.error('Fetch handyman error:', err);
        toast.error(t('errors.fetchHandymanFailed'));
      }
    };

    console.log("handymanId = ", handymanId);
    console.log('piSdkReady', piSdkReady);

    fetchHandyman();
  }, [handymanId, t]);

  const validateForm = (): string | null => {
    const numericPrice = Number(price);
    if (!price || numericPrice <= 0) return t('errors.priceMustBePositive');
    if (!date || date <= new Date()) return t('errors.dateMustBeFuture');
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateForm();
    if (error) {
      toast.error(error);
      return;
    }
    if (!piSdkReady) {
      toast.error(t('errors.piSdkNotReady'));
      return;
    }
    setLoading(true);
    try {
      const numericPrice = Number(price);
      const payment = await createPayment(
        numericPrice,
        `Booking ${handymanName}`,
        { handymanId, handymanName, date: date?.toISOString(), uid: user?.uid },
        {
          onReadyForServerApproval: async (paymentId) => {
            try {
              console.log('[DEBUG] Approving paymentId on server:', paymentId);
              const response = await apiClient.post('/api/payments/approve', { paymentId }, {
                headers: {
                  Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
              });
                setCurrentPayment(response.data.payment || response.data);
                console.log('[DEBUG] Approved Payment:', response.data);
            } catch (err: any) {
              console.error('Approve error:', err);
              toast.error(t('errors.approveFailed'));
            }
          },
          onReadyForServerCompletion: async (paymentId, txid) => {
            try {
              console.log('[DEBUG] Completing paymentId:', paymentId, 'txid:', txid);
              const response = await apiClient.post('/api/payments/complete', {
                paymentId,
                txid,
                handymanId,
                price: numericPrice,
                date: date?.toISOString(),
              }, {
                headers: {
                  Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
              });
              setCurrentPayment(response.data.payment || response.data);
              console.log('[DEBUG] Completed Payment:', response.data);
              toast.success(t('bookingSuccess'));
              navigate('/');
            } catch (err: any) {
              console.error('Complete error:', err);
              toast.error(t('errors.completeFailed'));
            }
          },
          onCancel: (paymentId) => {
            console.log('Cancelled:', paymentId);
            toast.info(t('bookingError') + ' (Cancelled)');
          },
          onError: (error) => {
            console.error('Payment error:', error);
            toast.error(t('bookingError') + ': ' + error.message);
          },
        }
      );
      setCurrentPayment(payment);
    } catch (err: any) {
      console.error('Booking error:', err);
      toast.error(t('bookingError') + ': ' + err.message);
    }
    setLoading(false);
  };

  const handleBack = () => {
    navigate(-1);
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Box className="booking-container main-content">
        <Typography variant="h5" className="booking-title" gutterBottom>
          {t('bookService')}
        </Typography>
        <Box component="form" onSubmit={handleSubmit} className="booking-form">
          <TextField
            label={t('handymanName')}
            value={handymanName}
            InputProps={{ readOnly: true }}
            variant="outlined"
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            className="booking-field"
          />
          <TextField
            label={t('pricePi')}
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            variant="outlined"
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            className="booking-field"
            error={!!price && Number(price) <= 0}
            helperText={!!price && Number(price) <= 0 ? t('errors.priceMustBePositive') : ''}
          />
          <DatePicker
            label={t('repairDate')}
            value={date}
            onChange={(newValue) => setDate(newValue)}
            slotProps={{
              textField: {
                required: true,
                variant: 'outlined',
                sx: { '& .MuiOutlinedInput-root': { borderRadius: 3 } },
                error: !!date && date <= new Date(),
                helperText: !!date && date <= new Date() ? t('errors.dateMustBeFuture') : '',
              },
            }}
            className="booking-field"
          />
          <TextField
            label={t('descriptionIssue')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            variant="outlined"
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            className="booking-field"
          />
          <Box className="actions-container">
            <button type="button" className="btn-back" onClick={handleBack}>
              {t('common.back')}
            </button>
            <button
              type="submit"
              disabled={loading || !piSdkReady || !price || Number(price) <= 0 || !date || date <= new Date()}
              className="btn-submit"
            >
              {loading ? <CircularProgress size={20} /> : t('bookNow')}
            </button>
          </Box>
        </Box>
      </Box>
    </LocalizationProvider>
  );
};

export default BookingForm;