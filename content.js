// Conteúdo do app: curiosidades, usos medicinais, quiz e tutorial.
window.CONTENT = I18N.content({
  facts: [
    { icon: '🧬', tag: '~12 mil anos atrás', text: 'Estudos genéticos (Science Advances, 2021) indicam que a cannabis foi domesticada no leste da Ásia, há cerca de 12 mil anos, quando a agricultura estava começando.' },
    { icon: '🔥', tag: '~2.500 anos atrás', text: 'A evidência mais antiga de maconha queimada pra uso psicoativo vem do cemitério de Jirzankal, nas montanhas Pamir (oeste da China): braseiros de madeira com resíduos ricos em THC.' },
    { icon: '📜', tag: '~440 a.C.', text: 'O historiador grego Heródoto descreveu os citas jogando sementes de cânhamo em pedras quentes dentro de tendas e "uivando de alegria" com o vapor.' },
    { icon: '🌿', tag: 'China antiga', text: 'A tradição chinesa atribui ao imperador Shen Nung o primeiro registro medicinal da planta. O texto que leva o nome dele, porém, foi compilado bem depois, por volta do século 1.' },
    { icon: '⛵', tag: 'Grandes navegações', text: 'Velas e cordas dos navios eram feitas de cânhamo. A palavra inglesa "canvas" (lona) vem justamente de "cannabis".' },
    { icon: '🗣️', tag: 'Brasil colonial', text: 'A palavra "maconha" vem de línguas bantas (como o quimbundo), trazidas por africanos escravizados. Daí também vêm "diamba" e "liamba".' },
    { icon: '🚫', tag: '1830', text: 'A Câmara Municipal do Rio de Janeiro proibiu o "pito do pango" em 1830, uma das primeiras leis contra a maconha no mundo. O alvo principal eram pessoas escravizadas.' },
    { icon: '💊', tag: '1839', text: 'O médico irlandês William O\'Shaughnessy estudou o uso da planta na Índia e a apresentou à medicina ocidental, para dor, espasmos e convulsões.' },
    { icon: '🧪', tag: '1964', text: 'O químico israelense Raphael Mechoulam, com Yechiel Gaoni, isolou e sintetizou o THC. Um ano antes, Mechoulam já tinha descrito a estrutura do CBD.' },
    { icon: '🧠', tag: '1988 – 1992', text: 'Cientistas descobriram o receptor CB1 no cérebro (1988) e a anandamida (1992), a "maconha" que o próprio corpo produz. O nome vem do sânscrito "ananda": êxtase, felicidade.' },
    { icon: '🔬', tag: 'Química', text: 'A planta tem mais de 100 canabinoides identificados. O cheiro vem dos terpenos, como mirceno, limoneno e pineno, os mesmos de frutas e ervas.' },
    { icon: '🕓', tag: '1971', text: 'O "4/20" nasceu com estudantes da escola San Rafael, na Califórnia, que marcavam de se encontrar às 4:20 da tarde. Não tem nada a ver com código policial.' },
    { icon: '🇯🇲', tag: 'Jamaica', text: 'Para o movimento rastafári, a erva é um sacramento. Desde 2015, a Jamaica permite o uso religioso e descriminalizou pequenas quantidades.' },
    { icon: '🇺🇾', tag: '2013', text: 'O Uruguai foi o primeiro país a legalizar todo o mercado de maconha recreativa, do cultivo à venda. O Canadá veio em seguida, em 2018.' },
    { icon: '⚖️', tag: '2024', text: 'No Brasil, o STF decidiu que portar maconha para uso pessoal não é crime (vira infração administrativa) e fixou 40 g ou 6 plantas fêmeas como referência para diferenciar usuário de traficante.' },
    { icon: '🏥', tag: '2019', text: 'A Anvisa (RDC 327/2019) liberou a venda de produtos à base de cannabis em farmácias brasileiras, com receita médica.' },
  ],

  medical: [
    { icon: '⚡', title: 'Epilepsias graves', level: 'forte', text: 'O CBD (Epidiolex) foi aprovado pela FDA em 2018 para as síndromes de Dravet e Lennox-Gastaut, epilepsias raras que resistem a outros remédios.' },
    { icon: '🤢', title: 'Náusea da quimioterapia', level: 'forte', text: 'Canabinoides sintéticos, como dronabinol e nabilona, são usados desde os anos 1980 contra náusea e vômito causados pela quimioterapia.' },
    { icon: '🦵', title: 'Espasticidade na esclerose múltipla', level: 'forte', text: 'O spray de THC + CBD (nabiximols, vendido no Brasil como Mevatyl desde 2017) alivia a rigidez muscular na esclerose múltipla.' },
    { icon: '🩹', title: 'Dor crônica', level: 'moderada', text: 'Uma revisão das Academias Nacionais dos EUA (2017) encontrou evidência substancial de alívio da dor crônica em adultos, mas o efeito costuma ser modesto.' },
    { icon: '🍽️', title: 'Apetite (HIV/AIDS)', level: 'moderada', text: 'O dronabinol é aprovado para estimular o apetite em pessoas com perda de peso grave causada pela AIDS.' },
    { icon: '🔎', title: 'Ainda em estudo', level: 'estudo', text: 'Ansiedade, insônia, autismo, Parkinson e outras condições estão sendo pesquisadas, mas a evidência ainda é limitada ou mista.' },
  ],

  care: [
    'Não substitui consulta médica: tratamento com cannabis é com receita e acompanhamento.',
    'Cérebro em formação (adolescentes) é mais sensível aos efeitos.',
    'Quem tem histórico familiar de psicose ou esquizofrenia corre mais risco.',
    'Uso frequente pode gerar dependência: segundo o CDC, cerca de 3 em cada 10 usuários têm algum grau de transtorno por uso.',
    'Não dirija sob efeito.',
  ],

  quiz: [
    { q: 'Qual foi o primeiro país a legalizar todo o mercado de maconha recreativa?', options: ['Holanda', 'Uruguai', 'Canadá', 'Jamaica'], a: 1, why: 'O Uruguai, em 2013. Na Holanda a venda nos coffeeshops é tolerada, mas o cultivo comercial nunca foi legalizado.' },
    { q: 'Quem isolou e sintetizou o THC em 1964?', options: ['Albert Hofmann', 'Sigmund Freud', 'Raphael Mechoulam', 'William O\'Shaughnessy'], a: 2, why: 'Raphael Mechoulam, com Yechiel Gaoni, em Israel. Hofmann foi quem descobriu o LSD.' },
    { q: 'De onde vem o nome "anandamida", a substância que o corpo produz?', options: ['Do latim "anima"', 'Do sânscrito "ananda" (êxtase)', 'Do nome do cientista Anand', 'Do grego "andros"'], a: 1, why: '"Ananda" quer dizer êxtase ou felicidade em sânscrito.' },
    { q: 'A palavra inglesa "canvas" (lona) vem de...', options: ['Cannabis', 'Canoa', 'Canela', 'Canal'], a: 0, why: 'Velas e lonas eram feitas de fibra de cânhamo, e o nome veio junto.' },
    { q: 'Qual é a origem real do "4/20"?', options: ['Código policial para maconha', 'Aniversário de Bob Marley', 'Estudantes que se encontravam às 4:20', 'Número de compostos da planta'], a: 2, why: 'Um grupo de estudantes da Califórnia, em 1971. As outras são lendas: Bob Marley nasceu em 6 de fevereiro.' },
    { q: 'Que remédio à base de CBD a FDA aprovou em 2018?', options: ['Epidiolex', 'Ritalina', 'Dramin', 'Rivotril'], a: 0, why: 'O Epidiolex, para epilepsias graves como Dravet e Lennox-Gastaut.' },
    { q: 'Onde está a evidência mais antiga de maconha queimada (~2.500 anos)?', options: ['Egito', 'Montanhas Pamir, oeste da China', 'Índia', 'México'], a: 1, why: 'No cemitério de Jirzankal: braseiros com resíduos ricos em THC.' },
    { q: 'Que cidade brasileira proibiu o "pito do pango" em 1830?', options: ['Salvador', 'São Paulo', 'Recife', 'Rio de Janeiro'], a: 3, why: 'O Rio de Janeiro, numa das primeiras proibições do mundo.' },
    { q: 'Em 2024, que quantidade o STF fixou como referência para diferenciar usuário de traficante?', options: ['10 g', '25 g', '40 g', '100 g'], a: 2, why: '40 g ou 6 plantas fêmeas.' },
    { q: 'Qual é o principal receptor do THC no cérebro, descoberto em 1988?', options: ['CB1', 'GABA-A', 'D2', 'H1'], a: 0, why: 'O CB1, do sistema endocanabinoide.' },
    { q: 'Segundo Heródoto, que povo inalava vapor de cânhamo em tendas?', options: ['Vikings', 'Citas', 'Maias', 'Fenícios'], a: 1, why: 'Os citas, povo nômade das estepes, por volta de 440 a.C.' },
    { q: 'De onde vem o cheiro característico da maconha?', options: ['Do THC', 'Do CBD', 'Dos terpenos', 'Da clorofila'], a: 2, why: 'Dos terpenos, como mirceno, limoneno e pineno. THC e CBD quase não têm cheiro.' },
  ],

  steps: [
    { emoji: '🧰', title: 'Separe o kit', text: 'Seda, piteira (um pedaço de papel firme ou um filtro pronto), dichavador e uma superfície limpa, como uma bandeja ou um livro.' },
    { emoji: '🌀', title: 'Dichave', text: 'Desfaça a erva até ficar fina e uniforme. Tire talos e sementes, que furam a seda e deixam a queima torta.' },
    { emoji: '📄', title: 'Faça a piteira', text: 'Dobre a ponta do papel em sanfona (zigue-zague) umas 3 ou 4 vezes e enrole o resto em volta. Fica um cilindro firme que segura a erva.' },
    { emoji: '📐', title: 'Monte', text: 'Seda com a cola para cima, na borda mais longe de você. Coloque a piteira numa ponta e espalhe a erva por igual ao longo da seda.' },
    { emoji: '🤌', title: 'Modele', text: 'Segure a seda com os polegares e indicadores e role para frente e para trás até a erva virar um cilindro uniforme.' },
    { emoji: '👅', title: 'Feche', text: 'Dobre a borda sem cola por baixo da erva, role para cima até a cola, umedeça a cola com a língua e sele, começando pelo lado da piteira.' },
    { emoji: '✨', title: 'Finalize', text: 'Compacte pela ponta aberta com algo fino, como uma caneta ou um palito, e torça a ponta. Pronto!' },
  ],

  tips: [
    'Seda fina queima mais devagar e com menos gosto de papel.',
    'Dichavado bem uniforme = queima por igual.',
    'Não aperte demais: o ar precisa passar.',
    'Se ficou torto, desfaça e tente de novo: todo mundo começa assim.',
  ],

  phrases: [
    'Mais um pra conta! 🌿',
    'Anotado, parceiro ✍️',
    'Paz, amor e números ✌️',
    'Tá registrado, tá guardado 📒',
    'Curte a brisa 🎶',
    'Respira fundo e relaxa 😌',
  ],
});
