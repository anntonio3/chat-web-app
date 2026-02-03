import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class TestService {

  private API_URL = 'http://localhost:8181';

  constructor(private http: HttpClient) {}

  testProtegido() {
    return this.http.get(`${this.API_URL}/api/perfil`);
  }
}

