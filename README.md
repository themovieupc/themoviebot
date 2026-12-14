# TheMovieBot

TheMovieBot és el bot de Telegram de la comunitat de cinema TheMovieUPC. Serveix per decidir què veure, puntuar pel·lícules, organitzar sessions i guardar les fotos i les frases que fan gràcia al grup. Si ja el teniu a Telegram, escriviu `/guia` per consultar les ordres. Si voleu muntar una instància pròpia o provar un canvi, només necessiteu un bot de Telegram, un grup i un full de càlcul de Google.

## Instal·la el bot al teu grup

1. Obre una conversa amb [@BotFather](https://t.me/BotFather) a Telegram i envia `/newbot`. Tria un nom i un nom d’usuari acabat en `bot`. Guarda el token que et donarà i afegeix el bot al grup on el vulguis utilitzar. Per a les ordres normals en té prou de poder rebre ordres i enviar missatges i fotos.
2. Crea un full de càlcul **privat** amb el compte de Google que s’encarregarà del bot. Obre **Extensions → Apps Script** des d’aquest full. Copia tot el contingut de [Cumpleanos.gs](./Cumpleanos.gs), substitueix el contingut del fitxer de codi inicial i desa’l. Pots conservar el nom que li hagi donat Google.
3. Torna al full i recarrega la pàgina. Obre **Aniversaris → Connecta amb Telegram**. Si Google demana autorització, revisa els permisos i concedeix-los amb el compte que mantindrà el bot. Enganxa el token al diàleg del full.
4. El diàleg mostrarà una ordre del tipus `/vincular@ElTeuBot codi`. Copia **l’ordre exacta** al grup en menys de deu minuts. Torna al full, prem **D’acord** i confirma que el nom del grup és el correcte. Cada instal·lació queda vinculada a un grup.
5. Al grup, envia `/guia@ElTeuBot`, substituint el nom d’exemple pel del teu bot. La primera versió ja funciona per consulta periòdica. Deixa passar un cicle d’aproximadament un minut. Google pot retardar l’activador. Prova després `/ratejarpeli Alien 8,5` i `/veureratings peli:Alien`. Hauries de veure la nota amb el teu nom de perfil, tant al grup com a la pestanya **ratejar pelis**.

El codi s’executa als servidors de Google Apps Script amb el compte que n’ha autoritzat els activadors. Pots tancar el full i apagar l’ordinador. El repositori allotja el codi font. Els canvis que s’accepten a GitHub s’instal·len al bot seguint els passos d’actualització de més avall.

## Activa les respostes ràpides

En mode de consulta periòdica, Apps Script va a buscar les novetats a Telegram. Amb un *webhook*, Telegram avisa Apps Script quan hi ha una novetat. És opcional i serveix sobretot per agilitzar les ordres interactives.

1. A l’editor d’Apps Script, tria **Deploy → New deployment → Web app**. Configura **Execute as → Me** i **Who has access → Anyone**, de manera que Telegram hi pugui enviar peticions sense iniciar sessió a Google. Aquest permís correspon a l’aplicació web. El full de càlcul pot continuar privat.
2. Publica la implementació i copia l’URL de l’aplicació web acabada en `/exec`.
3. Al full, tria **Aniversaris → Activa les respostes ràpides** i enganxa-hi aquesta URL. El bot comprova que l’adreça respon, hi afegeix el secret del webhook i registra els tipus d’actualització que necessita. Conserva en privat l’adreça completa que conté el secret.
4. Prova `/saluda` al grup. Si el teu domini de Google restringeix l’accés anònim o l’URL retorna una redirecció, pots fer servir **Aniversaris → Torna a la consulta per minut**. El menú fa el canvi de mode i conserva les dades.

La configuració del desplegament es pot revisar a **Deploy → Manage deployments**. [Guia d’aplicacions web d’Apps Script](https://developers.google.com/apps-script/guides/web)

## Què es pot fer des de Telegram?

Els camps entre claudàtors són opcionals. Quan escriguis una ordre, substitueix aquests camps pel valor que vols i omet els claudàtors. Si al grup hi ha més d’un bot, pots afegir `@ElTeuBot` immediatament després del nom de l’ordre.

### Cinema

| Ordre | Exemple i resultat |
| --- | --- |
| `/ratejarpeli títol nota` | `/ratejarpeli La cosa 9,5` desa la pel·lícula, el nom del perfil de qui envia l’ordre i una nota de 0 a 10. |
| `/veureratings [persona:nom] [usuari:@usuari] [peli:títol]` | Escriu `/veureratings` per veure totes les notes. Pots filtrar per persona, pel·lícula o totes dues alhora. Per exemple, `/veureratings persona:Perfil de mostra peli:Alien`. El filtre `usuari:` permet cercar pel nom d’usuari públic quan consta a la puntuació. |
| `/recomanarpelis títol o preferències` | `/recomanarpelis Barbarella (1968), però amb més humor camp`. Posa el títol al principi i concreta què vols conservar o canviar després de la coma. El bot busca fitxes a la Viquipèdia en anglès i retorna fins a tres títols amb l’any i l’enllaç. Si disposa del model, pot explicar l’afinitat amb to cinèfil. |
| `/tria 1. opció 2. opció` | `/tria 1. Alien 2. Dune 3. Shrek` tria una de les opcions a l’atzar. També pots posar una opció numerada a cada línia. |

### Calendari i aniversaris

| Què hi vols fer? | Ordre |
| --- | --- |
| Consultar els plans o els aniversaris | `/calendari [dies]` i `/aniversaris [dies]`. Per defecte mostren set dies comptant avui. |
| Proposar una sessió | `/afegirplan 15/05 Cinefòrum de primavera`. Guarda l’ID que retorna el bot. |
| Canviar o cancel·lar una sessió | `/modificarplan ID [DD/MM] [descripció]` i `/esborrarplan ID`. Pots canviar només la data, només el text o les dues coses. |
| Apuntar o esborrar un aniversari | `/afegircumple 15/05 Persona Exemple` i `/esborrarcumple 15/05 Persona Exemple`. Per esborrar-lo han de coincidir el nom i la data. |

### Veritats i xat

| Ordre | Què fa |
| --- | --- |
| `/veritat` o `/fet` | Tria a l’atzar una de les frases desades. Pots estrenar el recull amb `/afegirveritat La sessió comença quan trobem el cable HDMI.` |
| `/eliminarveritat frase exacta` | Esborra la frase indicada. Cada persona pot fer una eliminació efectiva cada tres hores. |
| `/generarveritat [tema]` | Inventa una frase amb el to del grup. Recorda les últimes 12 bromes publicades entre tots els temes, encara que ningú les hagi guardades. Amb `/guardarveritat` pots afegir la del teu tema a la col·lecció de `/veritat`. |
| `/guardarveritat` | Desa l’última veritat que el bot ha generat i publicat al mateix tema de Telegram. Així la pots recuperar amb `/veritat`. |
| `/afegirmemoria text` | Desa una dada compartida per tots els temes del grup. Per exemple, `/afegirmemoria Les sessions dels dijous són a les 18 h.` La IA la tindrà en compte a `/chat` i `/generarveritat`. |
| `/chat pregunta` | Recorda les converses de tothom amb el bot dins del mateix tema. Per continuar un fil, respon directament al missatge del bot sense repetir `/chat`. |
| `/saluda` i `/guia` | El bot et saluda o mostra la guia d’ordres del grup. |

### Com continuar una conversa

Escriu `/chat Què portem al sopar de Nadal?`. Si el bot proposa pizza, prem **Respon** sobre aquella resposta i escriu `I quantes en comprem per a dotze?`. Una altra persona també pot continuar el fil, encara que entremig s’hagi parlat d’una altra cosa. Les respostes d’IA queden vinculades a la pregunta corresponent a Telegram.

També pots començar un missatge amb `@ElTeuBot` si Telegram el lliura al bot. Una ordre explícita té prioritat. Per exemple, si respons amb `/capalalbum` a una foto del bot, la desa a l’àlbum. Els missatges entre membres del grup queden fora de l’historial del bot.

### Fotos i cartells

**Per desar una foto que ja és al grup**, mantén premuda la foto, tria **Respon** i escriu `/capalalbum`. També pots posar l’ordre al peu de foto quan l’enviïs. Funciona encara que la foto l’hagi enviada una altra persona i encara que no la tinguis a la galeria. Telegram ha de permetre compartir-la. El bot confirma l’ordre amb un missatge. Amb `/obrelalbum` en torna a enviar una a l’atzar. També reconeix `/afegirimatge` i `/veureimatgerandom`.

**Per desar-la amb una reacció**, fes administrador el bot i permet la reacció estàndard 🍓 al grup. Qualsevol membre pot posar 🍓 en una foto nova sense Telegram Premium. També pots fer servir una càmera personalitzada associada a 📸 o 📷 si la tens disponible. Quan desa la foto, el bot ho confirma posant 🍓 a l’original, també si l’has desada amb una càmera. Si dues persones hi reaccionen, a la fototeca hi ha una sola entrada. El bot rep les reaccions tant en mode ràpid com en consulta periòdica. Per recuperar una foto antiga que el bot no havia rebut, respon-hi amb `/capalalbum`. [Reaccions a la Telegram Bot API](https://core.telegram.org/bots/api#messagereactionupdated)

**Per fer un cartell**, prova `/fercartell estil:neó Avui hi ha sessió doble`. Els estils disponibles són `mut`, `neó` i `western`. Els pots consultar amb `/fercartell estils`. Si omets l’estil, fa servir cinema mut. Si omets la frase, en tria una de **Veritats**. El mateix estil i el mateix text produeixen el mateix disseny. El codi dibuixa el PNG directament a Apps Script i admet frases de fins a 240 caràcters.

**Per treure una foto de l’àlbum**, respon amb `/treudelalbum` a la foto original o a la que ha mostrat el bot amb `/obrelalbum`. El missatge es conserva al xat. Si la voleu tornar a desar, responeu-hi amb `/capalalbum`.

## On es guarden les dades?

El bot prepara les pestanyes quan les necessita. Les llistes de frases i d’aniversaris comencen buides en una instal·lació nova. Conserva els noms de les pestanyes i les capçaleres si hi treballes a mà.

| Pestanya | Contingut i ús |
| --- | --- |
| **Aniversaris** | Una fila per persona, amb les columnes `Nom`, `Dia` i `Mes`. El bot comprova els aniversaris a partir de les 8 h, hora de Barcelona. |
| **Calendari** | Graella per setmanes on es poden escriure plans sota la data. **Aniversaris → Obre el calendari** porta al mes en curs. Fes servir l’ID de Telegram per modificar els plans creats amb una ordre. |
| **Veritats** | Una frase per fila, a partir d’A2, sota la capçalera `Veritat`. És el recull que utilitzen `/veritat`, `/fet` i els cartells sense text. |
| **Memòria** | Es crea amb la primera ordre `/afegirmemoria`. La columna A identifica el grup i la B conté el text que s’ha escrit després de l’ordre. Per corregir una dada, edita el text de la columna B. Per oblidar-la, esborra la fila. |
| **Missatges i queries al bot** | Registra les consultes directes i les ordres amb la resposta que Telegram ha confirmat, una fila per missatge enviat pel bot. Conté la data i hora de la consulta, un codi d’autor, els textos, l’ordre i els identificadors de grup, bot, tema i missatges que permeten reconstruir els fils. De les fotos només en desa el peu o la indicació `[Foto]`. |
| **Veritats pendents** | Cua per a la publicació diària. Escriu una frase per fila a la columna A sota la capçalera. La columna B, `ID d’enviament`, la gestiona el bot. |
| **ratejar pelis** | Tres columnes visibles, `Pel·lícula`, `Nom` i `Puntuació`. Si la persona tenia un nom d’usuari públic en puntuar, es desa com a nota de la cel·la del nom. |
| **Fototeca** | Referències de les fotos desades, amb el grup, el bot, l’ID únic i l’ID de fitxer de Telegram. El bot les torna a enviar des de Telegram sense descarregar els arxius a Drive. |
| **Índex de fotos** | Relaciona els missatges amb les fotos que el bot ha rebut perquè les pugui identificar si algú hi reacciona més tard. La selecció que pot sortir amb `/obrelalbum` és a **Fototeca**. |

A partir de les 12 h, hora de Barcelona, el bot pot publicar la primera veritat pendent i arxivar-la a **Veritats**. Amb la cua buida pot inventar-ne una localment si hi ha noms a **Aniversaris**. Si Telegram deixa un enviament en un estat incert, mira si el missatge ha arribat al grup i fes servir **Aniversaris → Revisa la veritat del dia** al full. Els activadors de Google poden executar-se amb retard.

## Configura la IA opcional

Crea una clau pròpia a OpenRouter. A Apps Script, obre **Configuració del projecte → Propietats de l’script**, afegeix la propietat `OPENROUTER_API_KEY`, enganxa-hi la clau i desa-la. Prova `/chat quin nom posaries a un cinefòrum de terror?`. El codi demana rutes de preu zero per a l’entrada i la sortida. Els proveïdors gratuïts tenen límits de peticions i de disponibilitat. [Claus d’OpenRouter](https://openrouter.ai/settings/keys) · [Límits del servei](https://openrouter.ai/docs/api/reference/limits)

Per a `/chat` i `/generarveritat`, OpenRouter rep la petició, una descripció de TheMovie, les frases de **Veritats**, les dades de **Memòria** i context de les converses amb la IA del mateix tema. Amb `/generarveritat` rep també les bromes generades recentment al grup per evitar repetir-ne les idees i els remats.

La pestanya **Missatges i queries al bot** es crea automàticament. El registre comença amb la nova versió. Si respons a un missatge anterior del bot, pot aprofitar els primers 700 caràcters de la resposta que Telegram li adjunta. Si cites una altra persona, el text citat queda fora de la consulta.

Tothom dins del tema comparteix el context. Als grups sense temes és comú a tot el grup. La IA prioritza el fil al qual respons, les converses recents i les anteriors amb paraules en comú amb la petició. El full conserva totes les files, però el bot limita el context de conversa a uns 24.000 caràcters per petició. Les ordres sense IA queden fora d’aquest context general. Si respons directament al resultat d’una ordre, el bot pot fer servir la resposta citada. El bot distingeix els participants sense passar els seus identificadors de Telegram al model.

Aviseu el grup que es desen les consultes. Si voleu retirar un intercanvi de l’historial, esborreu-ne les files al full privat. Esborrar un missatge a Telegram no n’elimina la còpia del full. Les dades desades amb `/afegirmemoria` i les veritats es gestionen a les seves pestanyes respectives.

Per a les recomanacions, el bot consulta la Viquipèdia amb el títol i pot passar al model les preferències i les fitxes que ha trobat. Sense clau, les consultes per títol encara poden retornar enllaços si s’han trobat pel·lícules relacionades. Les puntuacions, els plans, els aniversaris, l’àlbum i els cartells funcionen sense OpenRouter.

El bot demana primer [Muse Ember 1.1 gratuït](https://openrouter.ai/meta/muse-ember-1.1:free) per a les tres ordres d’IA. Cada consulta té fins a tres minuts des que comença a processar-se. Si el model falla temporalment o retorna una resposta buida, el bot pot fer dos reintents amb altres rutes gratuïtes dins del temps que queda. L’espera a la cua i el lliurament a Telegram poden afegir temps.

El token de Telegram, el grup vinculat i l’identificador del full es guarden a les propietats de l’script com a `TOKEN`, `GRUPO` i `LIBRO`. El menú de connexió se n’encarrega. Limita l’accés d’edició del full i del projecte a les persones que hagin de gestionar el bot, perquè els editors poden accedir a les propietats i a les dades.

## Manteniment i diagnòstic

| Símptoma | Què comprovar |
| --- | --- |
| No surt el menú **Aniversaris** | Desa el codi, torna al full des del qual vas obrir Apps Script i recarrega’l amb un compte editor. |
| El bot no respon al grup | Prova `/guia@ElTeuBot`. Revisa la vinculació, els permisos del bot i la pàgina **Execucions** d’Apps Script. En mode periòdic, comprova que existeix l’activador `leerComandos`. |
| L’activació ràpida retorna un error HTTP | Comprova l’accés anònim, l’URL `/exec` i la versió desplegada. La prova necessita una resposta directa 2xx. Pots recuperar la consulta periòdica des del menú del full. |
| Una reacció no desa una foto | Confirma que el bot és administrador i que el grup permet 🍓. Envia una foto nova i reacciona-hi amb 🍓. Si el bot no havia rebut la foto original, respon-hi amb `/capalalbum`. |
| Les ordres de cinema o de xat triguen | Prova una ordre local com `/veureratings`. La cerca a la Viquipèdia i la disponibilitat del model poden afegir temps. Una resposta posterior pot arribar abans. |

Per actualitzar una instal·lació, copia la versió nova del fitxer al projecte d’Apps Script i desa-la. Si fas servir webhook, obre **Deploy → Manage deployments**, edita amb el llapis la implementació activa, tria **New version** i prem **Deploy**. Així es conserva l’URL registrada a Telegram. Per tornar enrere, restaura el codi de la versió anterior a l’editor i selecciona aquella versió a la implementació. El menú **Posa els avisos en pausa** permet aturar el bot i **Connecta amb Telegram** permet reprendre’l.

## Com contribuir

Qualsevol persona de la comunitat pot proposar una idea, comunicar un error o enviar un canvi. Per explicar un error, indica l’ordre, el resultat que esperaves i què ha passat, amb dades d’exemple. [Obre una incidència](https://github.com/themovieupc/themoviebot/issues)

1. Clona el repositori de l’organització i crea una branca per al teu canvi. Si ja el tens clonat, entra a la carpeta i comença per `git switch main`.

   ```sh
   git clone https://github.com/themovieupc/themoviebot.git
   cd themoviebot
   git switch main
   git pull --ff-only
   git switch -c millora-fototeca
   ```

   Tria un nom de branca que descrigui el canvi. Qualsevol persona pot clonar el projecte. Per pujar-hi la teva branca, et cal permís d’escriptura en aquest repositori. Si encara et falta, demana’l a qui administra TheMovieUPC. Pots provar el canvi amb el teu bot, un grup de proves i un full buit.
2. Trobaràs tot el codi a [Cumpleanos.gs](./Cumpleanos.gs). `doPost` rep el webhook i `leerComandos` gestiona la consulta periòdica. `responderComando_` distribueix les ordres. `processarCuaIA_` permet executar fins a tres consultes d’IA alhora. Les operacions que modifiquen dades compartides utilitzen bloquejos i identificadors per gestionar els reintents.
3. Si afegeixes una ordre, revisa `COMANDES`, `GUIA_DEL_BOT`, el gestor corresponent i el menú de Telegram a `instalarComandos_`. Si canvies el menú de Telegram, actualitza el marcador de versió a `actualitzarFullVinculat_` perquè arribi als grups ja vinculats. Actualitza també els exemples d’aquest README.
4. Prova el recorregut sencer al teu grup. Per exemple, per a un canvi de fototeca, desa la mateixa foto des de dos comptes, revisa que hi hagi una sola fila a **Fototeca** i recupera-la amb `/obrelalbum`.
5. Revisa els canvis amb `git diff`, afegeix els fitxers que hagis modificat amb `git add` i crea el commit. Puja la branca amb `git push -u origin HEAD`. A GitHub, obre una *pull request* de la teva branca cap a `main`. Explica què has canviat i com ho has provat, amb dades fictícies a les captures i als exemples. [Pull requests de TheMovieBot](https://github.com/themovieupc/themoviebot/pulls)
