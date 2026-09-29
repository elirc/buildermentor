import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreRetrieval as subject } from '../../interview-03/_interviewer/reference.mjs';
const examples=[
  {
    "label": "Duplicate retrieval before a cutoff",
    "args": [
      [
        "s1",
        "s1",
        "s2",
        "s3"
      ],
      [
        "s1",
        "s4"
      ],
      2
    ],
    "expected": {
      "selected": [
        "s1",
        "s2"
      ],
      "hits": 1,
      "precision": 0.5,
      "recall": 0.5
    }
  },
  {
    "label": "No retrieved items",
    "args": [
      [],
      [
        "s1"
      ],
      2
    ],
    "expected": {
      "selected": [],
      "hits": 0,
      "precision": 0,
      "recall": 0
    }
  },
  {
    "label": "Empty relevant set follows the stated zero policy",
    "args": [
      [
        "s1"
      ],
      [],
      2
    ],
    "expected": {
      "selected": [
        "s1"
      ],
      "hits": 0,
      "precision": 0,
      "recall": 0
    }
  }
];
function freeze(value) {
  if(value && typeof value==='object') {
    for(const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
for(const example of examples) {
  test(example.label,()=>{
    const args=structuredClone(example.args);
    const before=structuredClone(args);
    freeze(args);
    assert.deepEqual(subject(...args),example.expected);
    assert.deepEqual(args,before);
  });
}
