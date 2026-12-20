export interface AuthResponse {
  accessToken: string;
  email: string;
  role: string;
}

export interface Pdf {
  _id: string;
  fileName: string;
  filePath: string;
  uploadedAt?: string;
  processingStatus?: "queued" | "processing" | "completed" | "failed";
  processingError?: string;
}

export interface ChatResponse {
  answer: string;
}
