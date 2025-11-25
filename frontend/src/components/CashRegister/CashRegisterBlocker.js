import React, { useState } from 'react';
import { useCashRegister } from '../../contexts/CashRegisterContext';
import { openCashRegister } from '../../services/api';
import { toast } from 'react-toastify';

const CashRegisterBlocker = () => {
  const { globalStatus, checkCashRegisterStatus } = useCashRegister();
  const [isOpening, setIsOpening] = useState(false);
  const [openingAmount, setOpeningAmount] = useState('');
  const [notes, setNotes] = useState('');

  const handleOpenCash = async (e) => {
    e.preventDefault();
    
    if (!openingAmount || parseFloat(openingAmount) < 0) {
      toast.error('Por favor ingresa un monto inicial válido');
      return;
    }

    setIsOpening(true);
    
    try {
      await openCashRegister({
        opening_amount: parseFloat(openingAmount),
        notes: notes.trim()
      });
      
      // Refrescar estado
      await checkCashRegisterStatus();
      
      toast.success('Caja registradora abierta correctamente');
      
      // Limpiar formulario
      setOpeningAmount('');
      setNotes('');
      
    } catch (error) {
      console.error('Error abriendo caja:', error);
      const errorMessage = error.response?.data?.error || 'Error abriendo la caja registradora';
      toast.error(errorMessage);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <div className="cash-register-blocker">
      <div className="overlay"></div>
      <div className="blocker-content">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-md-6 col-lg-5">
              <div className="card border-warning shadow-lg">
                <div className="card-header bg-warning text-dark text-center">
                  <h4 className="mb-0">
                    <i className="fas fa-cash-register me-2"></i>
                    Caja Registradora Requerida
                  </h4>
                </div>
                <div className="card-body">
                  {globalStatus.hasOpenCash && globalStatus.openCashRegister?.user_id ? (
                    // Otra persona tiene la caja abierta
                    <div className="text-center">
                      <div className="alert alert-info">
                        <i className="fas fa-info-circle me-2"></i>
                        <strong>{globalStatus.openCashRegister.user_name}</strong> ya tiene una caja abierta.
                      </div>
                      <p className="text-muted mb-4">
                        Solo una persona puede tener la caja abierta a la vez. 
                        Contacta con {globalStatus.openCashRegister.user_name} para que cierre su caja 
                        o espera a que termine su turno.
                      </p>
                      <button 
                        className="btn btn-secondary"
                        onClick={() => window.location.reload()}
                      >
                        <i className="fas fa-sync-alt me-2"></i>
                        Verificar Estado
                      </button>
                    </div>
                  ) : (
                    // Puede abrir la caja
                    <div>
                      <div className="alert alert-warning">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        Para trabajar en la aplicación, primero debes abrir la caja registradora.
                      </div>
                      
                      <form onSubmit={handleOpenCash}>
                        <div className="mb-3">
                          <label htmlFor="openingAmount" className="form-label">
                            <i className="fas fa-dollar-sign me-1"></i>
                            Monto Inicial *
                          </label>
                          <div className="input-group">
                            <span className="input-group-text">$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="form-control"
                              id="openingAmount"
                              value={openingAmount}
                              onChange={(e) => setOpeningAmount(e.target.value)}
                              placeholder="0.00"
                              required
                              autoFocus
                            />
                          </div>
                          <div className="form-text">
                            Ingresa el dinero en efectivo con el que inicias el turno
                          </div>
                        </div>

                        <div className="mb-4">
                          <label htmlFor="notes" className="form-label">
                            <i className="fas fa-sticky-note me-1"></i>
                            Notas (opcional)
                          </label>
                          <textarea
                            className="form-control"
                            id="notes"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Observaciones del inicio de turno..."
                            rows="3"
                          />
                        </div>

                        <div className="d-grid">
                          <button
                            type="submit"
                            className="btn btn-warning btn-lg"
                            disabled={isOpening}
                          >
                            {isOpening ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                                Abriendo Caja...
                              </>
                            ) : (
                              <>
                                <i className="fas fa-unlock me-2"></i>
                                Abrir Caja Registradora
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <style jsx>{`
        .cash-register-blocker {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .overlay {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(5px);
        }
        
        .blocker-content {
          position: relative;
          z-index: 10;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
        }
        
        .card {
          animation: slideIn 0.3s ease-out;
        }
        
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(-20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default CashRegisterBlocker;