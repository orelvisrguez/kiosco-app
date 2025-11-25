import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Modal, Form, Badge } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../../services/api';
import { formatDate } from '../../utils/helpers';

const Categories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  });

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const response = await getCategories();
      setCategories(response.data);
    } catch (error) {
      console.error('Error cargando categorías:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleShowModal = (category = null) => {
    if (category) {
      setEditingCategory(category);
      setFormData({
        name: category.name,
        description: category.description || ''
      });
    } else {
      setEditingCategory(null);
      setFormData({ name: '', description: '' });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingCategory(null);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, formData);
        toast.success('Categoría actualizada correctamente');
      } else {
        await createCategory(formData);
        toast.success('Categoría creada correctamente');
      }
      
      handleCloseModal();
      loadCategories();
    } catch (error) {
      console.error('Error guardando categoría:', error);
    }
  };

  const handleDelete = async (category) => {
    if (window.confirm(`¿Estás seguro de eliminar la categoría "${category.name}"?`)) {
      try {
        await deleteCategory(category.id);
        toast.success('Categoría eliminada correctamente');
        loadCategories();
      } catch (error) {
        console.error('Error eliminando categoría:', error);
      }
    }
  };

  if (loading) {
    return (
      <Container fluid>
        <div className="d-flex justify-content-center align-items-center" style={{ height: '50vh' }}>
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Cargando...</span>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid className="fade-in">
      {/* Encabezado */}
      <Row className="mb-4">
        <Col>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="fw-bold text-dark mb-1">
                <i className="fas fa-tags me-2 text-primary"></i>
                Gestión de Categorías
              </h2>
              <p className="text-muted">Organiza tus productos por categorías</p>
            </div>
            <Button variant="primary" onClick={() => handleShowModal()}>
              <i className="fas fa-plus me-2"></i>
              Nueva Categoría
            </Button>
          </div>
        </Col>
      </Row>

      {/* Tabla de categorías */}
      <Card>
        <Card.Header>
          <h5 className="mb-0">
            <i className="fas fa-list me-2"></i>
            Categorías ({categories.length})
          </h5>
        </Card.Header>
        <Card.Body className="p-0">
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Descripción</th>
                <th>Fecha de Creación</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id}>
                  <td>
                    <strong>{category.name}</strong>
                  </td>
                  <td>
                    {category.description || (
                      <span className="text-muted">Sin descripción</span>
                    )}
                  </td>
                  <td>
                    <small className="text-muted">
                      {formatDate(category.created_at)}
                    </small>
                  </td>
                  <td>
                    <Badge bg={category.active ? 'success' : 'secondary'}>
                      {category.active ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </td>
                  <td>
                    <div className="btn-group" size="sm">
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleShowModal(category)}
                        title="Editar"
                      >
                        <i className="fas fa-edit"></i>
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => handleDelete(category)}
                        title="Eliminar"
                      >
                        <i className="fas fa-trash"></i>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          
          {categories.length === 0 && (
            <div className="text-center py-5 text-muted">
              <i className="fas fa-tags fa-3x mb-3"></i>
              <p>No se encontraron categorías</p>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Modal para crear/editar categoría */}
      <Modal show={showModal} onHide={handleCloseModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="fas fa-tags me-2"></i>
            {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
          </Modal.Title>
        </Modal.Header>
        
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Nombre *</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Nombre de la categoría"
                required
              />
            </Form.Group>
            
            <Form.Group>
              <Form.Label>Descripción</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Descripción de la categoría (opcional)"
              />
            </Form.Group>
          </Modal.Body>
          
          <Modal.Footer>
            <Button variant="secondary" onClick={handleCloseModal}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit">
              <i className="fas fa-save me-2"></i>
              {editingCategory ? 'Actualizar' : 'Crear'} Categoría
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default Categories;