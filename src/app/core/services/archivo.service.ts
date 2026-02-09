import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ArchivoService {

  private readonly API_URL = 'http://localhost:8181/api/archivos';

  constructor(private http: HttpClient) {}

  /**
   * Subir archivo al servidor
   */
  subirArchivo(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post(`${this.API_URL}/upload`, formData);
  }
}