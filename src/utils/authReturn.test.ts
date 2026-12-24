import test from 'node:test';
import assert from 'node:assert/strict';
import {authReturnUrl} from './authReturn';
test('sign-in always returns to public production or local development',()=>{
  for (const host of ['ammas-naap.vercel.app','ammas-naap-khan-f2f7.vercel.app','ammas-naap-preview.vercel.app']) {
    assert.equal(authReturnUrl('https://'+host),'https://ammas-naap.vercel.app/');
  }
  assert.equal(authReturnUrl('http://localhost:3000'),'http://localhost:3000/');
});
