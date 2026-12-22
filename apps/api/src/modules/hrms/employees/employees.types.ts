export interface EmployeeListItem {
  id: number;
  employeeId: string | null;
  username: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  profilePic: string | null;
  role: string;
  department: string | null;
  designation: string | null;
  jobFunctionId: number | null;
  jobFunctionName: string | null;
  teamId: number | null;
  teamName: string | null;
  reportingManagerId: number | null;
  reportingManagerName: string | null;
  dateOfJoining: string | null;
  employmentType: string;
  isActive: boolean;
}

export interface EmployeeProfile extends EmployeeListItem {
  personalEmail: string | null;
  alternateContact: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  workLocation: string | null;
  address: string | null;
  emergencyContact: string | null;
  onboardingNotes: string | null;
  createdAt: string;
  documents: Array<{
    id: number;
    category: string;
    docType: string;
    originalName: string;
    uploadedAt: string;
  }>;
  auditHistory: Array<{
    id: number;
    actorUserId: number;
    actorName: string | null;
    action: string;
    previousValues: Record<string, unknown> | null;
    newValues: Record<string, unknown> | null;
    createdAt: string;
  }>;
}
