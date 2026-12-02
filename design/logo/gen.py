# Генератор вариантов логотипа cube CRM: однолинейный алфавит + 5 знаков. Вывод — variants.html и SVG-файлы.
CUBE='M 48 8 L 84 28 L 84 68 L 48 88 L 12 68 L 12 28 Z M 12 28 L 48 48 L 84 28 M 48 48 L 48 88'
TOP='M 48 8 L 84 28 L 48 48 L 12 28 Z'
OPEN='M 84 30 L 84 28 L 48 8 L 12 28 L 12 68 L 48 88 L 84 68 L 84 62 M 12 28 L 48 48 L 84 28 M 48 48 L 48 88'
INNER='M 48 34 L 62 42 L 62 58 L 48 66 L 34 58 L 34 42 Z M 34 42 L 48 50 L 62 42 M 48 50 L 48 66'
# Однолинейные буквы: базовая линия y=28, x-высота 10, заглавные 0..28. (путь, ширина)
G={
 'c':('M 17.4 13.6 A 9 9 0 1 0 17.4 24.4',19),
 'u':('M 2 10 V 19.5 A 8 8 0 0 0 18 19.5 V 10 M 18 19.5 V 28',20),
 'b':('M 2 0 V 28 M 2 19 A 9 9 0 1 0 20 19 A 9 9 0 1 0 2 19',22),
 'e':('M 2 19 H 20 A 9 9 0 1 0 17.6 25.2',22),
 'C':('M 24.6 5 A 14 14 0 1 0 24.6 23',26),
 'R':('M 2 28 V 0 H 12.5 A 7.5 7.5 0 0 1 12.5 15 H 2 M 12.5 15 L 20 28',21),
 'M':('M 2 28 V 0 L 14 17 L 26 0 V 28',28),
 ' ':('',12),
}
def word(text, x0=0, y0=0, gap=4.5, cls=''):
    out=[]; x=x0
    for ch in text:
        d,w=G[ch]
        if d: out.append(f'<path{cls} transform="translate({x} {y0})" d="{d}"/>')
        x+=w+gap
    return ''.join(out), x-gap-x0
def svg(body, vb, label='cube CRM', sw=2.5):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{label}"><title>{label}</title><g fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{body}</g></svg>'

V={}
# 1. Чистая линия — тот же куб, новые буквы
w1,W1=word('cube',112,38); w2,W2=word('CRM',112+W1+20,38)
V['1-line']=('Чистая линия','Знакомый куб и та же идея, но буквы нарисованы заново дугами — надпись читается словом, а не набором скобок.',
  svg(f'<path d="{CUBE}"/>{w1}{w2}', f'0 0 {112+W1+20+W2+6} 96'), svg(f'<path d="{CUBE}"/>','0 0 96 96'))
# 2. Грань — верхняя грань залита фиолетовым, CRM фиолетовым
w1,W1=word('cube',112,38); w2,W2=word('CRM',112+W1+20,38,cls=' stroke="#7C3AED"')
V['2-face']=('Грань','Верхняя грань куба залита фирменным фиолетовым: знак узнаётся даже маленьким, «CRM» вторит акценту.',
  svg(f'<path d="{TOP}" fill="#7C3AED" stroke="none"/><path d="{CUBE}"/>{w1}{w2}', f'0 0 {112+W1+20+W2+6} 96'),
  svg(f'<path d="{TOP}" fill="#7C3AED" stroke="none"/><path d="{CUBE}"/>','0 0 96 96'))
# 3. Открытый куб — правое ребро разомкнуто, куб читается как «c»
w1,W1=word('cube',112,38); w2,W2=word('CRM',112+W1+20,38)
V['3-open']=('Открытый куб','Правая грань разомкнута — куб превращается в букву «c» и в образ открытой системы: заявки заходят внутрь.',
  svg(f'<path d="{OPEN}"/>{w1}{w2}', f'0 0 {112+W1+20+W2+6} 96'), svg(f'<path d="{OPEN}"/>','0 0 96 96'))
# 4. Вложенный — внутри куба малый куб: клиент внутри воронки; композиция столбиком
w1,W1=word('cube',0,0); w2,W2=word('CRM',0,0)
tot=W1+20+W2; ox=(220-tot)/2
w1,_=word('cube',ox,118); w2,_=word('CRM',ox+W1+20,118)
V['4-nested']=('Вложенный','Малый куб внутри большого — клиент внутри вашей системы. Вертикальная компоновка для заставки и Telegram-аватара.',
  svg(f'<g transform="translate(62 0)"><path d="{CUBE}"/><path d="{INNER}" fill="#7C3AED" stroke="#7C3AED"/></g>{w1}{w2}','0 0 220 152'),
  svg(f'<path d="{CUBE}"/><path d="{INNER}" fill="#7C3AED" stroke="#7C3AED"/>','0 0 96 96'))
# 5. Капля — толще линия, на вершине куба капля (фирменная капельная анимация)
w1,W1=word('cube',112,38,gap=4); w2,W2=word('CRM',112+W1+16,38,gap=4)
DROP='M 48 -12 C 48 -12 38.5 0 38.5 6 A 9.5 9.5 0 0 0 57.5 6 C 57.5 0 48 -12 48 -12 Z'
V['5-drop']=('Капля','Плотнее линия и капля на вершине куба — продолжение фирменных капельных анимаций, мягче и дружелюбнее.',
  svg(f'<g transform="translate(0 8)"><path d="{CUBE}"/><path d="{DROP}" fill="#7C3AED" stroke="none"/></g>{w1}{w2}', f'0 -6 {112+W1+16+W2+6} 112', sw=3.2),
  svg(f'<g transform="translate(0 4) scale(.92) translate(4 6)"><path d="{CUBE}"/><path d="{DROP}" fill="#7C3AED" stroke="none"/></g>','0 0 96 96', sw=3.4))
# текущий логотип для сравнения — пути из app/core/ui.js
CUR_GLYPHS=[(108,'M 20 4 L 4 4 L 4 28 L 20 28'),(140,'M 4 4 L 4 28 L 20 28 L 20 4'),(172,'M 4 0 L 4 28 L 20 28 L 20 12 L 4 12'),(204,'M 4 16 L 20 16 L 20 4 L 4 4 L 4 28 L 20 28'),(252,'M 20 0 L 4 0 L 4 28 L 20 28'),(284,'M 4 28 L 4 0 L 20 0 L 20 14 L 4 14 L 20 28'),(316,'M 4 28 L 4 0 L 16 16 L 28 0 L 28 28')]
CURSVG=svg('<path d="M 48 8 L 84 28 L 84 68 L 48 88 L 12 68 L 12 28 L 48 8 L 48 48 L 84 28 L 48 48 L 12 28 L 48 48 L 48 88"/>'+''.join(f'<path transform="translate({x} 39)" d="{d}"/>' for x,d in CUR_GLYPHS),'0 0 360 112',sw=2)
CUR=open('../../app/assets/icon.svg').read()
cards=[]
for k,(name,desc,full,mark) in V.items():
    open(f'{k}.svg','w').write(full); open(f'{k}-icon.svg','w').write(mark)
    n=k.split('-')[0]
    cards.append(f'''<section class="card"><header><b>{n}. {name}</b><span>{desc}</span></header>
<div class="pair"><div class="tile light">{full}</div><div class="tile dark">{full}</div></div>
<div class="sizes"><div class="nav light"><div style="width:144px">{full}</div></div><div class="nav dark"><div style="width:144px">{full}</div></div>
<div class="app light">{mark}</div><div class="app dark">{mark}</div><div class="fav">{mark}</div><div class="tg">{mark}</div></div></section>''')
page=f'''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>cube CRM — варианты логотипа</title>
<style>
:root{{--ink:#7C3AED}}
*{{box-sizing:border-box}}body{{margin:0;font:15px/1.5 Inter,system-ui,sans-serif;background:#FAFAFC;color:#000;padding:32px 24px 64px}}
h1{{font-size:28px;letter-spacing:-.02em;margin:0 0 6px}}p.lead{{color:#52525B;margin:0 0 28px;max-width:760px}}
.grid{{display:grid;gap:24px;max-width:1200px}}
.card{{background:#fff;border-radius:12px;box-shadow:inset 0 0 0 1px #D4D4D8;padding:20px;display:flex;flex-direction:column;gap:16px}}
.card header{{display:flex;flex-direction:column;gap:2px}}.card header b{{font-size:18px}}.card header span{{color:#52525B;font-size:14px}}
.pair{{display:grid;grid-template-columns:1fr 1fr;gap:12px}}
.tile{{border-radius:8px;padding:28px 24px;display:flex;align-items:center;justify-content:center;min-height:150px}}
.tile svg{{width:100%;max-width:340px;height:auto}}
.light{{background:#FAFAFC;color:#000;box-shadow:inset 0 0 0 1px #E4E4E7}}.dark{{background:#111115;color:#fff}}
.sizes{{display:flex;flex-wrap:wrap;gap:12px;align-items:center}}
.nav{{border-radius:8px;padding:14px 16px}}.nav svg{{width:100%;height:auto;display:block}}
.app{{width:72px;height:72px;border-radius:16px;display:flex;align-items:center;justify-content:center}}.app svg{{width:48px;height:48px}}
.fav{{width:32px;height:32px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #E4E4E7;display:flex;align-items:center;justify-content:center;color:#000}}.fav svg{{width:24px;height:24px}}
.tg{{width:56px;height:56px;border-radius:50%;background:#7C3AED;color:#fff;display:flex;align-items:center;justify-content:center}}.tg svg{{width:34px;height:34px}}
.cur{{display:flex;gap:16px;align-items:center;margin-bottom:24px;color:#52525B;font-size:14px}}.cur .tile{{min-height:80px;padding:12px 18px;width:260px}}
@media (max-width:640px){{.pair{{grid-template-columns:1fr}}}}
</style></head><body>
<h1>Логотип cube CRM — 5 вариантов</h1>
<p class="lead">Однолинейный стиль бренда сохранён, «cube CRM» — в прежнем регистре. Каждый вариант показан на светлом и тёмном фоне, в меню (144 px — минимум по брендбуку), иконкой приложения, во вкладке браузера и аватаром Telegram-бота.</p>
<div class="cur"><span>Сейчас:</span><div class="tile light">{CURSVG}</div></div>
<div class="grid">{"".join(cards)}</div></body></html>'''
open('variants.html','w').write(page)
print('ok', list(V))
