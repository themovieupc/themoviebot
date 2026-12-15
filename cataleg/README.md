# Catàleg de TheMovieBot

El catàleg és una instantània de dades estructurades de [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) sota CC0. Les consultes de [tools/cataleg.py](../tools/cataleg.py) es fan amb [QLever](https://qlever.dev/wikidata). No cal configurar cap compte per consultar les pel·lícules des del bot.

Hi ha 240.280 identificadors principals de pel·lícules, documentals, animació i anime amb anys entre 1888 i 2026. La selecció pren l’any de la primera data de publicació indicada, recull les durades expressades en minuts i agrupa els gèneres en 43 categories. La llengua és la de l’obra original. Els enllaços de cada resultat permeten revisar-ne la fitxa i les fonts.

## Format

Cada fitxer és un TSV en UTF8 comprimit amb gzip, sense capçalera. Cada fila conté els camps següents, en ordre.

1. Identificador de Wikidata, com ara `Q41132`.
2. Any.
3. Títol i variants, amb les etiquetes anglesa, multilingüe, catalana i castellana disponibles.
4. Gèneres.
5. Països de producció.
6. Direcció.
7. Durada en minuts.
8. Nombre d’enllaços a projectes Wikimedia.
9. Llengües originals.

El separador intern de les llistes és `|`. El primer títol determina el bloc del registre principal. El prefix `*` identifica una còpia per trobar l’obra des d’un altre bloc amb un títol alternatiu. No participa en el sorteig. Per exemple, es pot trobar la mateixa obra amb «El viatge de Chihiro» i «Spirited Away».

## Actualització de dades

Des de l’arrel del repositori, executa `python tools/cataleg.py RUTA_TEMPORAL` amb Python 3 i curl. Fes servir una carpeta buida fora del repositori per obtenir una nova instantània. Si reutilitzes una carpeta, es llegeixen els CSV que hi hagi. Per ampliar els anys admesos, revisa el rang d’anys del generador.

El programa escriu els 16 blocs comprimits i substitueix la secció generada al final de `Cumpleanos.gs`, amb les seves signatures i la selecció de reserva. Executa `node --test tests/*.cjs` i revisa conjuntament el codi i les dades abans de publicar. Si les signatures d’una instal·lació anterior i els blocs publicats deixen de coincidir, aquella instal·lació farà servir el catàleg parcial fins que se n’actualitzi el codi.
