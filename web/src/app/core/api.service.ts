import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Paged } from './models';

type Params = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: Params): Promise<T> {
    return firstValueFrom(this.http.get<T>(path, { params: toParams(params) }));
  }

  page<T>(path: string, params?: Params): Promise<Paged<T>> {
    return this.get<Paged<T>>(path, params);
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(path, body));
  }

  postForm<T>(path: string, form: FormData): Promise<T> {
    return firstValueFrom(this.http.post<T>(path, form));
  }

  getBlob(path: string): Promise<Blob> {
    return firstValueFrom(this.http.get(path, { responseType: 'blob' }));
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(path, body));
  }

  delete(path: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(path));
  }
}

function toParams(params?: Params): HttpParams {
  let result = new HttpParams();
  if (!params) {
    return result;
  }

  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') {
      result = result.set(key, String(value));
    }
  }

  return result;
}
