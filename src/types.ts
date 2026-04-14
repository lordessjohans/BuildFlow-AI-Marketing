export interface Lead {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  projectType: 'Renovation' | 'New Build' | 'Repair' | 'Other';
  budgetRange: 'Under $50k' | '$50k - $100k' | '$100k+' | 'Custom';
  message?: string;
  status: 'New' | 'Contacted' | 'Qualified' | 'Closed';
  createdAt: any; // Firestore Timestamp
  source?: string;
}
