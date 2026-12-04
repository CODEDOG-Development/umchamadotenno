# Despedida do Ivan — Operação Despedida

Landing page com login para os convidados da despedida de solteiro (12/12/2026), com tema Warframe.
Feito por **CodeDog**.

## Como funciona
1. **Transmissão de abertura** com a Lotus (dá para pular).
2. **Login**: cada convidado entra com o próprio nome + o próprio Warframe favorito.
   Warframe escrito errado (ex.: "Nekrons") não gasta tentativa: a página sugere a grafia certa.
3. Login certo abre a **Navegação** (estilo star chart do Warframe): mapa da Terra com nós de missão,
   painel da missão com o emblema do sindicato, contagem regressiva, endereço, Google Maps, Waze,
   Google Agenda, transmissão da Lotus digitada com som e o **Somachord** tocando *The Second Dream*.

O endereço fica **criptografado** (AES-256-GCM + PBKDF2) dentro do `js/config.js`.
Quem abrir o código-fonte vê só texto embaralhado: a chave nasce das respostas certas.

## Estrutura
```
index.html              → estrutura das 3 telas
css/style.css           → visual (seções numeradas de 1 a 12)
js/config.js            → dados da missão (GERADO pelo gerador — não editar à mão)
js/cripto.js            → o "cofre": normaliza respostas, tranca e destranca
js/warframes.js         → lista oficial de Warframes (autocompletar e corretor)
js/app.js               → comportamento (sons, partículas, boot, login, briefing)
ferramentas/gerador.html→ ferramenta do organizador para gerar o config.js
assets/                 → fundo, Lotus, emblema, Terra girando (terra.webp), música
assets/tenno/           → retratos do esquadrão (t1 Styanax, t2 Rhino, t3 Nekros, t4 Nokko, t5 Limbo)
```

## Colocando os dados reais
1. Abra `ferramentas/gerador.html` no navegador.
2. Preencha os convidados (Nome = Warframe), local, endereço, horário etc.
3. Clique em **Gerar config.js** → **Baixar** e substitua `js/config.js`.

O `config.js` atual já tem a missão completa: **BH Shopping** (BR-356, 3049 - Belvedere, BH) em 12/12/2026 às 15h.

| Convidado | Warframe |
|---|---|
| Pedro Jaworski | Rhino |
| Daniel Pontara | Nokko |
| João Fredelli | Nekros |
| Heron Peixoto | Limbo |
| Ivan Moura (noivo) | Styanax |

Vale o primeiro nome ou o nome completo; acentos, maiúsculas e "Prime" não importam.
No gerador, cada convidado é uma linha: `Nome Sobrenome = Warframe = frase (opcional)`.

## Publicar no GitHub Pages
Suba a pasta num repositório → Settings → Pages → branch `main` / root.
Não suba a pasta `ferramentas/` se não quiser (ela não revela nada, só tranca).

## Observação de segurança
É uma barreira de verdade contra curiosos, mas as respostas são palavras simples:
alguém muito insistente poderia testar combinações. Para uma despedida, é mais que suficiente.

## Créditos
A animação da Terra veio de um GIF do Mundo Educação (recortada em círculo); o crédito aparece no canto do mapa.
Os retratos dos Warframes têm nomes neutros (t1…t5) para o código não entregar as senhas.
