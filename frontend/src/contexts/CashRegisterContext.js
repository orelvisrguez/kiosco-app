import React, { createContext, useContext, useState, useEffect } from 'react';
import { getCashRegisterStatus } from '../services/api';
import { toast } from 'react-toastify';

const CashRegisterContext = createContext();

export const useCashRegister = () => {
  const context = useContext(CashRegisterContext);
  if (!context) {
    throw new Error('useCashRegister debe ser usado dentro de CashRegisterProvider');
  }
  return context;
};

export const CashRegisterProvider = ({ children }) => {
  const [cashRegisterStatus, setCashRegisterStatus] = useState({
    isOpen: false,
    cashRegister: null,
    globalStatus: {
      hasOpenCash: false,
      openCashRegister: null,
      canOpenCash: true
    },
    loading: true,
    error: null
  });

  const [requiresCashRegister, setRequiresCashRegister] = useState(false);

  const checkCashRegisterStatus = async () => {
    try {
      setCashRegisterStatus(prev => ({ ...prev, loading: true, error: null }));
      
      const response = await getCashRegisterStatus();
      const { isOpen, cashRegister, globalStatus } = response.data;
      
      setCashRegisterStatus({
        isOpen,
        cashRegister,
        globalStatus,
        loading: false,
        error: null
      });
      
      // Verificar si se requiere caja registradora abierta
      setRequiresCashRegister(!isOpen);
      
      return { isOpen, cashRegister, globalStatus };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Error verificando estado de caja';
      
      setCashRegisterStatus(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
      
      // Si el error indica que se requiere caja registradora, activar el bloqueo
      if (error.response?.data?.code === 'CASH_REGISTER_REQUIRED') {
        setRequiresCashRegister(true);
      }
      
      console.error('Error verificando estado de caja:', error);
      return null;
    }
  };

  const openCashRegister = async (openingAmount, notes = '') => {
    try {
      // Esta función se implementará en el componente CashRegister
      // Aquí solo actualizamos el estado después de la apertura exitosa
      await checkCashRegisterStatus();
      toast.success('Caja registradora abierta correctamente');
      setRequiresCashRegister(false);
    } catch (error) {
      toast.error('Error abriendo caja registradora');
      throw error;
    }
  };

  const closeCashRegister = async (closingAmount, notes = '', forceClose = false) => {
    try {
      // Esta función se implementará en el componente CashRegister
      // Aquí solo actualizamos el estado después del cierre exitoso
      await checkCashRegisterStatus();
      toast.success('Caja registradora cerrada correctamente');
      setRequiresCashRegister(true);
    } catch (error) {
      toast.error('Error cerrando caja registradora');
      throw error;
    }
  };

  const refreshStatus = () => {
    checkCashRegisterStatus();
  };

  // Verificar estado inicial solamente
  useEffect(() => {
    checkCashRegisterStatus();
    
    // Verificar estado cada 5 minutos en lugar de 30 segundos para reducir re-renderizados
    const interval = setInterval(checkCashRegisterStatus, 300000); // 5 minutos
    
    return () => clearInterval(interval);
  }, []);

  const value = {
    // Estado
    ...cashRegisterStatus,
    requiresCashRegister,
    
    // Acciones
    checkCashRegisterStatus,
    openCashRegister,
    closeCashRegister,
    refreshStatus,
    
    // Utilidades
    isBlocked: requiresCashRegister,
    canAccessModules: !requiresCashRegister,
    needsToOpenCash: requiresCashRegister
  };

  return (
    <CashRegisterContext.Provider value={value}>
      {children}
    </CashRegisterContext.Provider>
  );
};