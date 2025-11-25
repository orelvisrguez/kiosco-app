import api from './api';

// Servicio para manejar configuraciones del sistema
class SettingsService {
  // Obtener todas las configuraciones
  async getSettings() {
    try {
      const response = await api.get('/settings');
      return response.data;
    } catch (error) {
      console.error('Error obteniendo configuraciones:', error);
      throw error;
    }
  }

  // Obtener una configuración específica
  async getSetting(key) {
    try {
      const response = await api.get(`/settings/${key}`);
      return response.data;
    } catch (error) {
      console.error(`Error obteniendo configuración ${key}:`, error);
      throw error;
    }
  }

  // Actualizar configuraciones en lote
  async updateSettings(settings) {
    try {
      const response = await api.put('/settings', { settings });
      return response.data;
    } catch (error) {
      console.error('Error actualizando configuraciones:', error);
      throw error;
    }
  }

  // Actualizar una configuración específica
  async updateSetting(key, value) {
    try {
      const response = await api.put(`/settings/${key}`, { value });
      return response.data;
    } catch (error) {
      console.error(`Error actualizando configuración ${key}:`, error);
      throw error;
    }
  }

  // Crear nueva configuración
  async createSetting(setting) {
    try {
      const response = await api.post('/settings', setting);
      return response.data;
    } catch (error) {
      console.error('Error creando configuración:', error);
      throw error;
    }
  }

  // Eliminar configuración
  async deleteSetting(key) {
    try {
      const response = await api.delete(`/settings/${key}`);
      return response.data;
    } catch (error) {
      console.error(`Error eliminando configuración ${key}:`, error);
      throw error;
    }
  }

  // Resetear configuraciones a valores por defecto
  async resetSettings() {
    try {
      const response = await api.post('/settings/reset');
      return response.data;
    } catch (error) {
      console.error('Error reseteando configuraciones:', error);
      throw error;
    }
  }

  // Obtener configuraciones agrupadas por categoría
  async getSettingsByCategory() {
    try {
      const settings = await this.getSettings();
      const grouped = {};
      
      settings.forEach(setting => {
        if (!grouped[setting.category]) {
          grouped[setting.category] = [];
        }
        grouped[setting.category].push(setting);
      });
      
      return grouped;
    } catch (error) {
      console.error('Error obteniendo configuraciones agrupadas:', error);
      throw error;
    }
  }
}

export default new SettingsService();