import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Chat } from '../models/chat.model';

@Injectable({
  providedIn: 'root'
})
export class ChatService {

  private readonly API_URL = 'http://localhost:8181/api/chats';

  constructor(private http: HttpClient) {}


  // Listar todos los chats del usuario autenticado

  listarMisChats(): Observable<Chat[]> {
    return this.http.get<Chat[]>(`${this.API_URL}/me`);
  }


  // Obtener un chat específico por ID

  obtenerChatPorId(idChat: number): Observable<Chat> {
    return this.http.get<Chat>(`${this.API_URL}/${idChat}`);
  }

  /**
 * ✅ Obtener detalles de un chat específico
 */
  obtenerDetallesChat(idChat: number): Observable<Chat> {
    return this.http.get<Chat>(`${this.API_URL}/${idChat}`);
  }
}
