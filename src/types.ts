export interface CarRecord {
  id: string;
  ownerId: string;
  carName: string;
  plateNumber: string;
  odometerKm: number;
  carImage: string;
  insurancePolicyNumber: string;
  insuranceExpiryDate: string;
  fastagNumber: string;
  fastagBalance: number;
  pucNumber: string;
  pucExpiryDate: string;
  rcNumber?: string;
  rcFrontImage: string;
  rcBackImage: string;
  driverName: string;
  driverPhone: string;
  driverLicenseNumber: string;
  driverLicenseExpiryDate: string;
  driverLicenseImage: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceLogRecord {
  id: string;
  ownerId: string;
  carId: string;
  serviceDate: string;
  odometerKm: number;
  oilChanged: boolean;
  oilChangeKm: number;
  nextOilChangeKm: number;
  partsReplaced: string;
  cost: number;
  notes: string;
  createdAt: string;
}

export interface FuelLogRecord {
  id: string;
  ownerId: string;
  carId: string;
  fillDate: string;
  odometerKm: number;
  liters: number;
  cost: number;
  notes: string;
  createdAt: string;
}

