"""Google Play listing for Girouette (10 languages), built from the App Store fiche: title, short (<=80), full description.
Writes media/girouette/play-listing.json."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
g = json.load(open(os.path.join(HERE, 'fiches-appstore.json'), encoding='utf-8'))['girouette']
PLAY = {'fr-FR': 'fr-FR', 'en-US': 'en-US', 'es-ES': 'es-ES', 'pt-BR': 'pt-BR', 'de-DE': 'de-DE', 'it': 'it-IT', 'ja': 'ja-JP', 'ko': 'ko-KR', 'tr': 'tr-TR', 'pl': 'pl-PL'}
SHORT = {
 'fr-FR': 'Fais pivoter la tour, enchaîne les combos et terrasse le Coq de fer !',
 'en-US': 'Rotate the tower, chain combos and bring down the Iron Rooster!',
 'es-ES': '¡Gira la torre, encadena combos y derrota al Gallo de Hierro!',
 'pt-BR': 'Gire a torre, encadeie combos e derrote o Galo de Ferro!',
 'de-DE': 'Drehe den Turm, verkette Kombos und besiege den Eisernen Hahn!',
 'it': 'Ruota la torre, concatena combo e sconfiggi il Gallo di Ferro!',
 'ja': '塔を回転させ、コンボをつなぎ、鉄の雄鶏を倒せ！',
 'ko': '탑을 회전시키고 콤보를 이어 강철 수탉을 쓰러뜨리세요!',
 'tr': 'Kuleyi döndür, kombolar yap ve Demir Horoz’u alt et!',
 'pl': 'Obracaj wieżę, łącz kombosy i pokonaj Żelaznego Koguta!',
}
TITLE = {'fr-FR': 'Girouette : la tour qui tourne', 'en-US': 'Girouette: The Turning Tower'}
out = {}
for loc, pl in PLAY.items():
    s = SHORT[loc]; assert len(s) <= 80, (loc, len(s))
    t = TITLE.get(loc, 'Girouette'); assert len(t) <= 30, (loc, len(t))
    out[pl] = {'title': t, 'shortDescription': s, 'fullDescription': g[loc]['description']}
os.makedirs(os.path.join(HERE, 'media', 'girouette'), exist_ok=True)
json.dump(out, open(os.path.join(HERE, 'media', 'girouette', 'play-listing.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print({k: (len(v['title']), len(v['shortDescription'])) for k, v in out.items()})
