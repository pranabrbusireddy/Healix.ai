import { db } from './firebaseConfig';
import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  query,
  orderBy
} from 'firebase/firestore';

const PATIENTS_COLLECTION = 'patients';

/**
 * FIREBASE FIRESTORE SERVICE
 * 
 * This service connects to Firebase Firestore to persist patient data.
 * All operations are real-time and sync with the cloud database.
 */

export const PatientService = {
  /**
   * GET /api/patients
   * Retrieves all patient records from Firestore, ordered by timestamp (newest first).
   */
  async getAllPatients() {
    try {
      const patientsRef = collection(db, PATIENTS_COLLECTION);
      const q = query(patientsRef, orderBy('timestamp', 'desc'));
      const querySnapshot = await getDocs(q);

      const patients = [];
      querySnapshot.forEach((doc) => {
        patients.push({ id: doc.id, ...doc.data() });
      });

      return patients;
    } catch (error) {
      console.error("Firebase Error: Failed to fetch patients", error);
      return [];
    }
  },

  /**
   * POST /api/patients
   * Saves a new patient record to Firestore.
   */
  async createPatient(patient) {
    try {
      const patientsRef = collection(db, PATIENTS_COLLECTION);

      // Remove id before adding (Firestore will generate its own)
      const { id, ...patientData } = patient;

      const docRef = await addDoc(patientsRef, patientData);
      console.log(`[Firebase] New patient created with ID: ${docRef.id}`);

      return { ...patient, id: docRef.id };
    } catch (error) {
      console.error("Firebase Error: Failed to save patient", error);
      throw new Error("Could not save patient data to Firebase");
    }
  },

  /**
   * PUT /api/patients/:id/status
   * Updates patient status (e.g., from 'new' to 'reviewed')
   */
  async updatePatientStatus(id, status) {
    try {
      const patientRef = doc(db, PATIENTS_COLLECTION, id);
      await updateDoc(patientRef, { status });
      console.log(`[Firebase] Patient ${id} status updated to: ${status}`);
    } catch (error) {
      console.error("Firebase Error: Failed to update patient status", error);
      throw new Error("Could not update patient status");
    }
  }
};

