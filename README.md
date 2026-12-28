# MIL CAMERA V3 — Vision Lab

V3 extinde V2 cu moduri Starlight, Edge Detect, Dehaze Pro, Amber Scope și o secțiune de detectare a camerelor disponibile browserului.

## Publicare
Încarcă conținutul arhivei în repository-ul GitHub Pages existent, suprascriind fișierele V2. Păstrează structura `css/` și `js/`.

## Funcții
- Cameră live, comutare frontală/spate, zoom software, torch dacă browserul îl expune.
- 12 moduri vizuale software: Normal, Night, Infrared-style, Thermal false-color, X-Ray edge scan, Mist, Cyberpunk, Monochrome, Starlight, Edge Detect, Dehaze Pro, Amber Scope.
- Fotografie PNG cu efectele aplicate.
- Înregistrare WebM a imaginii procesate; include microfon dacă browserul permite.
- Reglaje de luminozitate, contrast, saturație și zoom.
- Detectarea camerelor video vizibile browserului; camerele USB UVC pot apărea în lista de camere, în funcție de telefon/OS/browser.

## Limitări și integrare senzori
Filtrele software nu sunt senzori: nu măsoară temperatură, nu captează IR invizibil dacă senzorul nu este sensibil la IR și nu văd prin obiecte. Pentru termoviziune reală sau IR real este necesar un modul extern compatibil, driver și SDK/API oficial pentru acel model. Nu există un API web universal care să controleze toate camerele termice. Zoomul digital mărește imaginea existentă și nu adaugă detaliu optic; 200x pe telefon nu înseamnă 200x optic.

## Testare
Necesită HTTPS, permisiunea camerei și un browser cu `getUserMedia`, Canvas și `MediaRecorder`. Compatibilitatea audio, torch, USB și senzori depinde de dispozitiv și browser. Această arhivă nu a fost testată pe fiecare dispozitiv fizic.
