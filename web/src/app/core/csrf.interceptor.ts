import { HttpInterceptorFn } from '@angular/common/http';

function cookie(name: string) {
  return document.cookie
    .split('; ')
    .find((item) => item.startsWith(name + '='))
    ?.split('=')
    .slice(1)
    .join('=');
}

export const csrfInterceptor: HttpInterceptorFn = (request, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    const token = cookie('knowlibrary_csrf');
    if (token) {
      request = request.clone({
        setHeaders: { 'x-csrf-token': decodeURIComponent(token) },
        withCredentials: true,
      });
    }
  }
  return next(request);
};
