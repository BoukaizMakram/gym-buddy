import { IonContent, IonPage } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useState, useRef } from 'react';
import {
  saveCustomExercise,
  MUSCLE_GROUPS,
  EQUIPMENT_TYPES,
  EXERCISE_TYPES
} from '../lib/custom-exercises';

const CreateExercise: React.FC = () => {
  const history = useHistory();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    muscleGroup: '',
    equipment: '',
    otherMuscles: [] as string[],
    exerciseType: 'strength',
    imageUrl: '',
  });

  const [imagePreview, setImagePreview] = useState<string>('');

  const handleCancel = () => {
    history.goBack();
  };

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('Image size must be less than 5MB');
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setImagePreview(base64);
      setFormData(prev => ({ ...prev, imageUrl: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const handleMuscleGroupChange = (value: string) => {
    setFormData(prev => ({ ...prev, muscleGroup: value }));
  };

  const handleEquipmentChange = (value: string) => {
    setFormData(prev => ({ ...prev, equipment: value }));
  };

  const handleExerciseTypeChange = (value: string) => {
    setFormData(prev => ({ ...prev, exerciseType: value }));
  };

  const toggleOtherMuscle = (muscle: string) => {
    setFormData(prev => {
      const isSelected = prev.otherMuscles.includes(muscle);
      return {
        ...prev,
        otherMuscles: isSelected
          ? prev.otherMuscles.filter(m => m !== muscle)
          : [...prev.otherMuscles, muscle],
      };
    });
  };

  const handleSave = () => {
    // Validation
    if (!formData.name.trim()) {
      alert('Please enter an exercise name');
      return;
    }

    if (!formData.muscleGroup) {
      alert('Please select a muscle group');
      return;
    }

    if (!formData.equipment) {
      alert('Please select equipment');
      return;
    }

    // Save custom exercise
    try {
      saveCustomExercise({
        name: formData.name.trim(),
        muscleGroup: formData.muscleGroup,
        equipment: formData.equipment,
        otherMuscles: formData.otherMuscles,
        exerciseType: formData.exerciseType,
        imageUrl: formData.imageUrl,
      });

      // Navigate back to add exercise page
      history.goBack();
    } catch (error) {
      console.error('Error saving custom exercise:', error);
      alert('Failed to save exercise. Please try again.');
    }
  };

  const isSaveDisabled = !formData.name.trim() || !formData.muscleGroup || !formData.equipment;

  return (
    <IonPage>
      <IonContent scrollY={true}>
        <div style={{
          minHeight: '100vh',
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            paddingTop: '48px',
            borderBottom: '1px solid #f0f0f0',
          }}>
            <button
              onClick={handleCancel}
              style={{
                background: 'none',
                border: 'none',
                color: '#009dff',
                fontSize: '17px',
                fontWeight: 400,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Cancel
            </button>
            <span style={{
              fontSize: '17px',
              fontWeight: 600,
              color: '#1c1c1e',
            }}>
              Create Exercise
            </span>
            <button
              onClick={handleSave}
              disabled={isSaveDisabled}
              style={{
                background: 'none',
                border: 'none',
                color: isSaveDisabled ? '#c7c7cc' : '#009dff',
                fontSize: '17px',
                fontWeight: 600,
                cursor: isSaveDisabled ? 'not-allowed' : 'pointer',
                padding: 0,
              }}
            >
              Save
            </button>
          </div>

          {/* Form Content */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px',
          }}>
            {/* Image Upload */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '12px',
              }}>
                Exercise Image (Optional)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
              <button
                onClick={handleImageClick}
                style={{
                  width: '100%',
                  height: '160px',
                  backgroundColor: '#f5f5f7',
                  border: '2px dashed #c7c7cc',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Preview"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <div style={{
                    textAlign: 'center',
                    color: '#8e8e93',
                  }}>
                    <svg
                      width="40"
                      height="40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#8e8e93"
                      strokeWidth="1.5"
                      style={{ margin: '0 auto 8px' }}
                    >
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <div style={{ fontSize: '15px' }}>Tap to add image</div>
                  </div>
                )}
              </button>
            </div>

            {/* Exercise Name */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '8px',
              }}>
                Exercise Name *
              </label>
              <input
                type="text"
                placeholder="e.g., Barbell Bench Press"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  fontSize: '16px',
                  backgroundColor: '#f5f5f7',
                  border: 'none',
                  borderRadius: '12px',
                  outline: 'none',
                  color: '#1c1c1e',
                }}
              />
            </div>

            {/* Muscle Group */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '8px',
              }}>
                Primary Muscle Group *
              </label>
              <select
                value={formData.muscleGroup}
                onChange={(e) => handleMuscleGroupChange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  fontSize: '16px',
                  backgroundColor: '#f5f5f7',
                  border: 'none',
                  borderRadius: '12px',
                  outline: 'none',
                  color: formData.muscleGroup ? '#1c1c1e' : '#8e8e93',
                  cursor: 'pointer',
                }}
              >
                <option value="">Select muscle group</option>
                {MUSCLE_GROUPS.map(group => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </div>

            {/* Equipment */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '8px',
              }}>
                Equipment *
              </label>
              <select
                value={formData.equipment}
                onChange={(e) => handleEquipmentChange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '14px 16px',
                  fontSize: '16px',
                  backgroundColor: '#f5f5f7',
                  border: 'none',
                  borderRadius: '12px',
                  outline: 'none',
                  color: formData.equipment ? '#1c1c1e' : '#8e8e93',
                  cursor: 'pointer',
                }}
              >
                <option value="">Select equipment</option>
                {EQUIPMENT_TYPES.map(equipment => (
                  <option key={equipment} value={equipment}>{equipment}</option>
                ))}
              </select>
            </div>

            {/* Exercise Type */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '8px',
              }}>
                Exercise Type
              </label>
              <div style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
              }}>
                {EXERCISE_TYPES.map(type => (
                  <button
                    key={type.value}
                    onClick={() => handleExerciseTypeChange(type.value)}
                    style={{
                      padding: '10px 16px',
                      fontSize: '15px',
                      backgroundColor: formData.exerciseType === type.value ? '#009dff' : '#f5f5f7',
                      color: formData.exerciseType === type.value ? 'white' : '#1c1c1e',
                      border: 'none',
                      borderRadius: '20px',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Other Muscles */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '15px',
                fontWeight: 600,
                color: '#1c1c1e',
                marginBottom: '8px',
              }}>
                Other Muscles (Optional)
              </label>
              <div style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
              }}>
                {MUSCLE_GROUPS.filter(m => m !== formData.muscleGroup).map(muscle => (
                  <button
                    key={muscle}
                    onClick={() => toggleOtherMuscle(muscle)}
                    style={{
                      padding: '10px 16px',
                      fontSize: '15px',
                      backgroundColor: formData.otherMuscles.includes(muscle) ? '#009dff' : '#f5f5f7',
                      color: formData.otherMuscles.includes(muscle) ? 'white' : '#1c1c1e',
                      border: 'none',
                      borderRadius: '20px',
                      cursor: 'pointer',
                      fontWeight: 500,
                    }}
                  >
                    {muscle}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default CreateExercise;
