# Kontrol af version 1.0

- JavaScript syntakskontrol: bestået.
- Refererede lokale HTML-filer og aktiver: alle fundet.
- Login-side: kontrolleret i browser.
- Database: enhed B overtager; enhed A afvises og kan ikke generobre sessionen.
- Deaktiveret konto: afvises af backend.
- Administrativt tilbagekaldt session: kan ikke genaktiveres med genindlæsning.
- Testdata i databasen er rullet tilbage.
- Database RLS er aktiveret; ingen direkte klientadgang til profiltabellen.
- Supabase-advisor: de bevidst eksponerede, kontrollerede SECURITY DEFINER-RPCer giver advarsler; ingen andre fund ud over RLS uden direkte adgangspolitikker (tilsigtet).

GitHub-repository, udgivelse v1.0 og GitHub Pages er publiceret. Den publicerede login-side er kontrolleret. Administratorens første kontooprettelse med e-mailbekræftelse afventer ejeren. Fuld login- og brugeradministrationstest i browser afventer denne konto. Radiostreams er ikke afspillet under kontrollen.

GitHub-udgaven har endnu ingen sangmetadata eller landeopdeling i besøgstælleren. Den oprindelige webapp og Mac-app er uændrede.
