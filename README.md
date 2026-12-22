# Notas no Bolso

Caderno musical para iniciantes, com afinador, temas claro/escuro, repetição de trechos, cinco módulos de estudo e cinco melodias conhecidas para aprender de verdade. Depois delas, a biblioteca reúne dez estudos de blues e nove músicas em versões didáticas baseadas no material enviado, com links para ouvir cada referência.

## Rodar no desktop

```powershell
npm install
npm run dev
```

Abra o endereço exibido pelo Vite e permita acesso ao microfone.

## Rodar como software desktop

```powershell
npm run electron:dev
```

## Gerar executável Windows

```powershell
npm run electron:pack
```

Saída esperada:

```text
entrega-notas-0.7.0\Notas-no-Bolso-0.7.0.exe
```

Esse executável portátil inclui os arquivos necessários e pode ser transferido sozinho. A pasta `Notas no Bolso-win32-x64` também é gerada para diagnóstico; o executável interno dessa pasta depende dos arquivos ao redor.

## Gerar build web

```powershell
npm run build
```

## Gerar Android

Requer JDK 21 e Android SDK 35. O SDK e o JDK desta máquina já estão configurados. Para compilar e copiar o APK:

```powershell
npm run android:build
```

Saída esperada do APK debug:

```text
entrega-notas-0.7.0\Notas-no-Bolso-0.7.0-debug.apk
```

Aulas e fontes funcionam offline; o YouTube precisa de internet. O app pausa a captura em segundo plano. O botão Voltar fecha a ajuda, retorna ao treino ou minimiza o aplicativo.

Em **Trecho de prática**, escolha a parte inicial/final ou as notas exatas. A opção de repetir retorna ao início depois do último acerto. Praticar um fragmento não registra a música inteira como concluída.

## Limites atuais

Na versão 0.7.0, a área **Módulos** organiza cinco caminhos independentes: mapa das cordas, ritmo e tablatura, construção de acordes, blues em 12 compassos e pentatônica. Cada etapa combina teoria curta, uma missão prática, progresso persistente e acesso direto à música relacionada. Entrar no afinador inicia o microfone. O modo automático reconhece a corda solta; tocar em uma corda seleciona o modo manual. Leituras dentro de 5 cents por um segundo conferem a corda e avançam para a próxima. Nas lições, um novo ataque correto avança no primeiro quadro confiável mesmo com outras cordas vibrando; a sustentação sozinha não conta como outro toque. O app mantém a leitura enquanto consegue distinguir a frequência do ruído, rejeita modulações lentas do ambiente e não troca uma fundamental em queda pela oitava mais fraca. Um ataque que já existia antes de iniciar a prática é descartado. O botão do tom da música explica os acordes sem alterar a afinação.

O afinador analisa 8192 amostras e combina a estimativa temporal MPM com um refinamento espectral estreito da frequência fundamental. O refinamento não recebe a nota esperada e, portanto, não desloca uma nota errada artificialmente para o centro. Quando o fundamental está fraco demais, a estimativa temporal conservadora é mantida.

Durante uma música, um detector separado identifica o ataque de uma nova nota e reduz o espectro das cordas que continuam ressoando. Assim, a próxima nota pode ser aceita sem silenciar a anterior. Cada ataque só avança uma etapa, inclusive quando duas notas iguais aparecem em sequência; sinais mais de 25 cents fora da nota esperada continuam rejeitados.

As cinco primeiras músicas são melodias completas, em primeira posição e com no máximo a terceira casa: **Mary Had a Little Lamb**, **Brilha, Brilha, Estrelinha**, **Ode à Alegria**, **Parabéns pra Você** e **Amazing Grace**. O botão **Ouvir trecho** toca um guia sintetizado com contagem de entrada, BPM, compasso e duração das notas; **Ouvir gravação** abre a vídeo-aula vinculada. A faixa de prática permite escolher a parte inicial e final ou repetir um intervalo de notas.

A biblioteca também traz cinco composições didáticas de blues: **Blues de varanda**, **Blues: pergunta e resposta**, **Blues no quintal**, **Solo de blues iniciante** e **Ligados no blues**. Todas percorrem 12 compassos e mostram a relação I-IV-V com shuffle, pentatônica e turnaround. O solo é um estudo de linha melódica em primeira posição, uma nota por tempo, sem ligados. **Ligados no blues** é o oposto: cada par de notas acontece numa corda só, dedilhando apenas a primeira, para treinar hammer-on e pull-off. Os cinco estudos anteriores continuam disponíveis, totalizando dez estudos de blues.

## Afinações

O afinador aceita afinação padrão, 1/4 de tom, meio tom e um tom abaixo, além de **Drop D**, **DADGAD** e **Open G**. A escolha fica em *Ajustes de referência*. Cada preset descreve as seis cordas e, quando sai do padrão, o afinador renomeia as cordas pela altura real: em Drop D a 6ª aparece como Ré, com alvo de 73,42 Hz.

A afinação escolhida vale **somente para o afinador**. As tablaturas da biblioteca são escritas em afinação padrão, e o app avisa isso enquanto outro preset estiver ativo.

## Hammer-on, pull-off e bend

O seguidor de lições aceita uma nota que surge dentro do ataque anterior, sem novo dedilhado. A nota de origem que continua soando é tratada como sustentação, não como a chegada do ligado, e o ligado só é confirmado depois de a nova altura se manter por 90 ms. O bend tem tolerância de 45 cents, porque chega deslizando e costuma assentar abaixo do destino; uma nota presa comum continua exigindo 25 cents.

Os estudos hoje usam hammer-on e pull-off. O bend está implementado e testado no motor, mas nenhuma tablatura o utiliza ainda: a tablatura amarra a altura à casa pressionada, e um bend precisa mostrar a casa de origem enquanto soa a altura de destino. Isso pede um campo novo na nota antes de virar exercício.

## Acordes

Um acorde dedilhado por inteiro não tem uma altura só, e o detector monofônico sempre elege uma vencedora. Para os estudos de acorde o app passou a fazer outra pergunta: para cada nota do desenho do acorde, essa nota está soando? A verificação usa Goertzel nas frequências esperadas e funciona com as cordas sobrepostas, então uma batida valida o acorde inteiro. Dedilhar corda a corda continua funcionando pelo caminho antigo.

Limite conhecido: o segundo harmônico de uma corda cai exatamente na oitava acima dela. Quando o desenho repete a mesma nota em oitavas diferentes — um Sol aberto tem três — a corda grave sozinha pode fazer a aguda parecer presente. Oitavas dobradas são confirmadas com menos confiança do que classes de altura distintas.

O APK inclui `RECORD_AUDIO` e `MODIFY_AUDIO_SETTINGS`, ambas exigidas pelo fluxo de áudio do Capacitor instalado. O pedido de permissão não interrompe mais a inicialização. Em caso de falha, a mensagem mostra o código do erro. A validação em Redmi Note 10S / Android 13 ainda depende de teste físico.

- As músicas usam dedilhados didáticos. Alguns temas são simplificados; solos completos e o ritmo exato da gravação não são avaliados.
- Todas as adaptações usam afinação padrão, inclusive quando o afinador está em outro preset. A ajuda de cada música explica divergências nas cifras enviadas.
- O microfone compara notas individuais. Uma mesma altura em cordas diferentes não identifica a corda física com certeza.
- `npm test` cobre sinais sintéticos, sustain, cordas sobrepostas, ataques repetidos, oitavas erradas, trechos, repetição, ligados, bend, acordes sintéticos e as afinações alternativas. São 88 testes, e nenhum deles substitui testar com violão e microfone reais: os acordes de teste são somas de parciais com decaimento, não gravações de sala.
