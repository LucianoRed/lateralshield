# Apresentações do LateralShield

| Deck | Para quem | Arquivo |
|---|---|---|
| Apresentação do projeto | Comunidade e quem vai contribuir | [index.html](index.html) |
| Proposta de trabalho | Cliente que vai decidir pela avaliação | [cliente/index.html](cliente/index.html), com [roteiro e pendências](cliente/README.md) |
| Repasse | TAMs e Consultores que vão executar o projeto em clientes | [repasse/index.html](repasse/index.html), com [roteiro e pendências](repasse/README.md) |

O restante desta página trata do deck do projeto, em um único arquivo: [index.html](index.html). Abra no navegador; não há dependências além das fontes do Google Fonts.

Navegação: setas ← →, clique ou swipe. Nos slides com estágios, → avança o estágio antes de trocar de slide. O menu "Ir para" no rodapé salta para qualquer slide.

## Estrutura

| # | Slide | Conteúdo |
|---|---|---|
| 1 | Capa | Nome, os três pilares e o aviso de iniciativa independente |
| 2 | O problema | Diagrama em dois estágios: rede plana × rede contida |
| 3 | Método | 80/20, três pilares, quatro tecnologias |
| 4 | Controles | Mapa navegável: um card por tecnologia e um para a categoria geral |
| 5 | JBoss EAP | Os três controles para o legado que não pode ser atualizado |
| 6 | RHEL | Diagrama em dois estágios: SSH antes e depois do bastion |
| 7 | OpenShift | Machine Config Server e isolamento entre namespaces |
| 8 | Ansible Automation Platform | Chave de automação restrita à origem |
| 9 | Geral | O que vale para aplicações de qualquer tecnologia: namespaces isolados, filtro no Apache httpd e pipeline revisado |
| 10 | Incidentes | Medidas de emergência: três exemplos e as regras de dono, prazo e reversão |
| 11 | Estado atual | Controles escritos, validados e candidatos; fases do roadmap |
| 12 | Como participar | Validar, contribuir, relatar |

## Manutenção

- Os números dos slides 4 e 11 (controles escritos, validados, candidatos no roadmap) vêm de [catalogo/INDICE.md](../catalogo/INDICE.md) e de [docs/roadmap.md](../docs/roadmap.md). Atualize o deck quando eles mudarem.
- O número de recomendações do slide 10 vem da tabela de resumo de [docs/recomendacoes-para-incidentes.md](../docs/recomendacoes-para-incidentes.md).
- O layout segue o template "Red Hat moderno": um slide, uma ideia; pouco texto; diagramas em SVG. O CSS e o JavaScript são os do template; sem adições próprias. O mapa do slide 4 usa a grade de três colunas do template, com cinco cards.
- Os diagramas foram desenhados para projetor. No celular os slides funcionam, mas o texto dentro dos diagramas fica pequeno.

## Marca

O deck usa o logotipo da Red Hat, que é marca registrada. O LateralShield é uma iniciativa comunitária independente e não é um produto oficial nem suportado pela Red Hat — o aviso está na capa. Confirme se o uso do logotipo é adequado ao contexto antes de publicar ou distribuir o deck.
