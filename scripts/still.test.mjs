// Run: node --test scripts/still.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { still } from './still.mjs';

const check = (name, svg, expected) => test(name, () => assert.equal(still(svg), expected));

check('nothing moves', '<svg><g/></svg>', null);
check('a value between two', '<svg><rect y="0"><animate attributeName="y" dur="10s" keyTimes="0;0.8;1" values="0;100;100"/></rect></svg>',
  '<svg><rect y="50"></rect></svg>');
check('one of the steps', '<svg><text opacity="0">9<animate attributeName="opacity" dur="10s" calcMode="discrete" keyTimes="0;0.3;0.5" values="0;1;0"/></text></svg>',
  '<svg><text opacity="1">9</text></svg>');
check('a shorter loop has come round', '<svg><g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="2.5s"/></g><g><animate attributeName="x" dur="10s" values="1;1"/></g></svg>',
  '<svg><g transform="rotate(216)"></g><g x="1"></g></svg>');
check('the moment at which the most is to be seen', '<svg><g opacity="0"><animate attributeName="opacity" dur="10s" calcMode="discrete" keyTimes="0;0.7;0.8" values="0;1;0"/></g></svg>',
  '<svg><g opacity="1"></g></svg>');
check('CSS animations', '<svg><style>@keyframes up{}.a{animation:2s up infinite}</style><g class="a" style="animation-delay:1s"/></svg>',
  '<svg><style>@keyframes up{}.a{animation:2s up infinite;animation-delay:-0.8s}</style><g class="a" style="animation-delay:calc(1s - 0.8s)"/><style>*{animation-play-state:paused!important}</style></svg>');
check('several numbers in a value', '<svg><g><animateTransform attributeName="transform" type="translate" dur="10s" keyTimes="0;1" values="0 10;10 -10"/><path d="M0 0"/></g></svg>',
  '<svg><g transform="translate(4 2)"><path d="M0 0"/></g></svg>');
