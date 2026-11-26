@echo off
rem Abre el portfolio en el navegador. Deja esta ventana abierta mientras lo miras;
rem al cerrarla, la pagina deja de funcionar.
cd /d "%~dp0"
echo Portfolio en http://localhost:4795/  (cierra esta ventana para pararlo)
start "" http://localhost:4795/
py -m http.server 4795 --bind 127.0.0.1
pause
