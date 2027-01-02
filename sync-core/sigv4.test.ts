import { signS3Request } from './sigv4';

// Every expectation here was produced by AWS's own signer
// (@smithy/signature-v4 + @aws-crypto/sha256-js) signing the same request,
// before that dependency was removed — so this checks the hand-rolled chain
// against AWS's output rather than against itself. Regenerating them means
// reinstalling that package and diffing again, not editing the strings.
const CREDENTIALS = {
  accessKeyId: 'AKIDEXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
  region: 'ap-southeast-2',
  bucket: 'wealth-worth-test',
};
const SIGNING_DATE = new Date('2026-09-19T01:58:00Z');

const CASES: {
  name: string;
  method: string;
  objectKey: string;
  query: Record<string, string>;
  body: number[] | null;
  authorization: string;
  contentSha: string;
  url: string;
}[] = [
    {
      "name": "GET bucket root",
      "method": "GET",
      "objectKey": "",
      "query": {
        "x-wealthworth-nonce": "abc123"
      },
      "body": null,
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=b894b8d5ce885469c220ee14dd820c8ae3869f4bdc63f53e4482d90ab989f475",
      "contentSha": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/?x-wealthworth-nonce=abc123"
    },
    {
      "name": "PUT object",
      "method": "PUT",
      "objectKey": "1/latest.zip",
      "query": {
        "x-wealthworth-nonce": "zz9"
      },
      "body": [
        1,
        2,
        3,
        4,
        5
      ],
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=f8a479bceaebfb06ef565c09cfc5786f07ea80c11166ef13543bf96cd37e8f3b",
      "contentSha": "74f81fe167d99b4cb41d6d0ccda82278caee9f3e2f25d5e5a3936ff3dcec60d0",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/1/latest.zip?x-wealthworth-nonce=zz9"
    },
    {
      "name": "DELETE object with spaces",
      "method": "DELETE",
      "objectKey": "my board/2026-09-19 backup.zip",
      "query": {
        "x-wealthworth-nonce": "q1"
      },
      "body": null,
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=d90343ff13ba905c06d36f8e73b7b07708de449c9800c49736b57a9f9f645979",
      "contentSha": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/my board/2026-09-19 backup.zip?x-wealthworth-nonce=q1"
    },
    {
      "name": "GET subresource",
      "method": "GET",
      "objectKey": "",
      "query": {
        "x-wealthworth-nonce": "n2",
        "publicAccessBlock": ""
      },
      "body": null,
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=b313fafb0245256fa6a96476d1fc5f41911479dbecb407675a0557b86faf792a",
      "contentSha": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/?publicAccessBlock=&x-wealthworth-nonce=n2"
    },
    {
      "name": "GET list with prefix",
      "method": "GET",
      "objectKey": "",
      "query": {
        "list-type": "2",
        "prefix": "boards/1/",
        "x-wealthworth-nonce": "n3"
      },
      "body": null,
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=e2b1950024dde094eee6d38166857595b6418cf0bfbe26f804269cf38845d6ab",
      "contentSha": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/?list-type=2&prefix=boards%2F1%2F&x-wealthworth-nonce=n3"
    },
    {
      "name": "HEAD object with unicode key",
      "method": "HEAD",
      "objectKey": "超市/receipt.zip",
      "query": {
        "x-wealthworth-nonce": "n4"
      },
      "body": null,
      "authorization": "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20260919/ap-southeast-2/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=d4abdaf60e429a7941e89d93822d5d57a0416cce70edaf44fea539278ebacaa8",
      "contentSha": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "url": "https://wealth-worth-test.s3.ap-southeast-2.amazonaws.com/超市/receipt.zip?x-wealthworth-nonce=n4"
    }
  ];

describe('signS3Request', () => {
  it.each(CASES)('matches the AWS signer: $name', (testCase) => {
    const hostname = `${CREDENTIALS.bucket}.s3.${CREDENTIALS.region}.amazonaws.com`;
    const signed = signS3Request({
      method: testCase.method,
      hostname,
      path: testCase.objectKey ? `/${testCase.objectKey}` : '/',
      query: testCase.query,
      body: testCase.body ? new Uint8Array(testCase.body) : null,
      accessKeyId: CREDENTIALS.accessKeyId,
      secretAccessKey: CREDENTIALS.secretAccessKey,
      region: CREDENTIALS.region,
      service: 's3',
      date: SIGNING_DATE,
    });

    expect(signed.headers.authorization).toBe(testCase.authorization);
    expect(signed.headers['x-amz-content-sha256']).toBe(testCase.contentSha);
    expect(signed.headers['x-amz-date']).toBe('20260919T015800Z');
    expect(signed.url).toBe(testCase.url);
  });

  it('signs a different body to a different signature', () => {
    const base = {
      method: 'PUT',
      hostname: 'b.s3.ap-southeast-2.amazonaws.com',
      path: '/1/latest.zip',
      query: {},
      accessKeyId: CREDENTIALS.accessKeyId,
      secretAccessKey: CREDENTIALS.secretAccessKey,
      region: CREDENTIALS.region,
      service: 's3',
      date: SIGNING_DATE,
    };
    const one = signS3Request({ ...base, body: new Uint8Array([1]) });
    const two = signS3Request({ ...base, body: new Uint8Array([2]) });
    expect(one.headers.authorization).not.toBe(two.headers.authorization);
    expect(one.headers['x-amz-content-sha256']).not.toBe(
      two.headers['x-amz-content-sha256'],
    );
  });

  it('hashes an empty body to the well-known empty SHA-256', () => {
    const signed = signS3Request({
      method: 'GET',
      hostname: 'b.s3.ap-southeast-2.amazonaws.com',
      path: '/',
      query: {},
      body: null,
      accessKeyId: CREDENTIALS.accessKeyId,
      secretAccessKey: CREDENTIALS.secretAccessKey,
      region: CREDENTIALS.region,
      service: 's3',
      date: SIGNING_DATE,
    });
    expect(signed.headers['x-amz-content-sha256']).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });
});
