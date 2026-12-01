import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/common/configure-app.js';

describe('App, Auth, Users, Products & Expenses (e2e)', () => {
  let app: INestApplication<App>;
  let tempDir: string;
  let adminToken: string;

  beforeAll(async () => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), 'cashier-e2e-'));
    const dbPath = path.join(tempDir, 'test.db');
    const dbUrl = `file:${dbPath.replace(/\\/g, '/')}?connection_limit=1`;

    process.env.SQLITE_PATH = dbPath;
    process.env.DATABASE_URL = dbUrl;
    process.env.JWT_SECRET = 'e2e-test-jwt-secret-key-32-chars-plus';
    process.env.INITIAL_ADMIN_USERNAME = 'admin';
    process.env.INITIAL_ADMIN_PASSWORD = 'secret123';
    process.env.INITIAL_ADMIN_NAME = 'Shop Admin';

    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: path.resolve(import.meta.dirname, '..'),
      env: { ...process.env, DATABASE_URL: dbUrl },
      shell: true,
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'admin', password: 'secret123' })
      .expect(200);
    adminToken = loginRes.body.accessToken as string;
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('GET /health is public and confirms database connection', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('enforces authentication on protected routes and returns PublicUser on /auth/me', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(meRes.body).toEqual({
      id: 1,
      username: 'admin',
      fullName: 'Shop Admin',
      role: 'ADMIN',
      isActive: true,
    });
  });

  it('supports user creation, self credential update, admin credential update, role checks, and deletion', async () => {
    const createEmp = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'cashier1',
        password: 'password123',
        fullName: 'Cashier One',
        role: 'EMPLOYEE',
      })
      .expect(201);

    const empId = createEmp.body.id as number;
    expect(createEmp.body.passwordHash).toBeUndefined();

    const empLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'cashier1', password: 'password123' })
      .expect(200);
    const empToken = empLogin.body.accessToken as string;

    // Employee blocked from admin-only endpoints
    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${empToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ name: 'Shave', description: '', price: '40.00' })
      .expect(403);
    await request(app.getHttpServer())
      .get('/expenses')
      .set('Authorization', `Bearer ${empToken}`)
      .expect(403);

    // Employee can read products
    await request(app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${empToken}`)
      .expect(200);

    // Employee updates own credentials
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        currentPassword: 'password123',
        password: 'newpassword123',
        fullName: 'Cashier Updated',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'cashier1', password: 'newpassword123' })
      .expect(200);

    // Admin updates employee credentials and then deletes employee
    await request(app.getHttpServer())
      .patch(`/users/${empId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: 'cashier-renamed', password: 'adminreset99' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'cashier-renamed', password: 'adminreset99' })
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/users/${empId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Deleted user cannot log in and previous token is rejected
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'cashier-renamed', password: 'adminreset99' })
      .expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${empToken}`)
      .expect(401);
  });

  it('supports products CRUD with search, pagination, and soft-delete', async () => {
    const p1 = await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Haircut', description: 'Classic cut', price: '80' })
      .expect(201);
    expect(p1.body.price).toBe('80.00');

    await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Beard Trim', description: 'Razor trim', price: '45.5' })
      .expect(201);

    const searchRes = await request(app.getHttpServer())
      .get('/products?page=1&limit=10&search=Beard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].price).toBe('45.50');
    expect(searchRes.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });

    const updated = await request(app.getHttpServer())
      .patch(`/products/${p1.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: '90.00' })
      .expect(200);
    expect(updated.body.price).toBe('90.00');

    await request(app.getHttpServer())
      .delete(`/products/${p1.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/products/${p1.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('supports expenses CRUD, detail retrieval, and search filters', async () => {
    const created = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Barber Blades',
        amount: '150.5',
        note: 'Box of 100',
        spentAt: '2026-01-15T12:00:00.000Z',
      })
      .expect(201);

    expect(created.body.amount).toBe('150.50');
    expect(created.body.createdBy.username).toBe('admin');

    const detail = await request(app.getHttpServer())
      .get(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detail.body.createdBy.fullName).toBe('Shop Admin');

    const filtered = await request(app.getHttpServer())
      .get('/expenses?search=Blades&from=2026-01-01&to=2026-01-31')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(filtered.body).toHaveLength(1);
    expect(filtered.body[0].id).toBe(created.body.id);

    const updated = await request(app.getHttpServer())
      .patch(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amount: '175' })
      .expect(200);
    expect(updated.body.amount).toBe('175.00');

    await request(app.getHttpServer())
      .delete(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('supports receipt settings, cart workflow, receipt creation with idempotency, listing, and reprint tracking', async () => {
    // Save custom receipt settings (ADMIN)
    const updatedSettings = await request(app.getHttpServer())
      .put('/receipt-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        shopName: 'صالون الاختبار',
        address: 'القاهرة',
        phone: '01012345678',
        logoText: 'TS',
        footer: 'أهلا بكم',
        taxNumber: '999',
        showAddress: true,
        showPhone: true,
        showTaxNumber: true,
        showFooter: true,
        showLogo: true,
        paperWidth: 58,
      })
      .expect(200);
    expect(updatedSettings.body.paperWidth).toBe(58);

    // Create two products
    const s1 = await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'قص شعر', description: '', price: '100' })
      .expect(201);
    const s2 = await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'حلاقة ذقن', description: '', price: '50' })
      .expect(201);

    // Cart workflow: add, assign discount & payment, remove, clear, re-add & checkout
    await request(app.getHttpServer())
      .post('/receipts/cart/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productId: s1.body.id, qty: 1 })
      .expect(201);
    const cart2 = await request(app.getHttpServer())
      .post('/receipts/cart/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productId: s2.body.id, qty: 1 })
      .expect(201);
    expect(cart2.body.subtotal).toBe('150.00');

    const cartUpdated = await request(app.getHttpServer())
      .patch('/receipts/cart')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        discount: '10',
        paymentMethod: 'cash',
        amountReceived: '200',
        customerName: 'كريم',
      })
      .expect(200);
    expect(cartUpdated.body.total).toBe('140.00');
    expect(cartUpdated.body.changeGiven).toBe('60.00');

    const afterRemove = await request(app.getHttpServer())
      .delete(`/receipts/cart/items/${s2.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(afterRemove.body.items).toHaveLength(1);

    const cleared = await request(app.getHttpServer())
      .delete('/receipts/cart')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(cleared.body.items).toHaveLength(0);

    // Add again and checkout via cart
    await request(app.getHttpServer())
      .post('/receipts/cart/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ productId: s1.body.id, qty: 1 })
      .expect(201);
    await request(app.getHttpServer())
      .patch('/receipts/cart')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentMethod: 'card', customerName: 'عميل كارت' })
      .expect(200);

    const checkedOut = await request(app.getHttpServer())
      .post('/receipts/cart/checkout')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect(checkedOut.body.receiptNo).toBe(1001);
    expect(checkedOut.body.total).toBe('100.00');
    expect(checkedOut.body.paymentMethod).toBe('card');
    expect(checkedOut.body.settings.shopName).toBe('صالون الاختبار');

    // Direct POST /receipts with idempotency key replay
    const r1 = await request(app.getHttpServer())
      .post('/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'e2e-idem-1')
      .send({
        items: [{ productId: s2.body.id, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'cash',
        amountReceived: '60',
        customerName: 'طارق',
      })
      .expect(201);
    expect(r1.body.receiptNo).toBe(1002);
    expect(r1.body.changeGiven).toBe('10.00');

    const r1Replay = await request(app.getHttpServer())
      .post('/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Idempotency-Key', 'e2e-idem-1')
      .send({
        items: [{ productId: s2.body.id, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'cash',
        amountReceived: '60',
        customerName: 'طارق',
      })
      .expect(201);
    expect(r1Replay.body.id).toBe(r1.body.id);

    // Print & reprint log
    const pFirst = await request(app.getHttpServer())
      .post(`/receipts/${r1.body.id}/print`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pFirst.body.prints[0].isReprint).toBe(false);

    const pSecond = await request(app.getHttpServer())
      .post(`/receipts/${r1.body.id}/print`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pSecond.body.prints).toHaveLength(2);
    expect(pSecond.body.prints[1].isReprint).toBe(true);

    // Browse receipts with search
    const listRes = await request(app.getHttpServer())
      .get('/receipts?page=1&limit=10&search=طارق')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].receiptNo).toBe(1002);
  });

  it('computes income reports for ADMIN and blocks EMPLOYEE', async () => {
    // Create employee and verify 403 on /reports/income and /reports/today
    const emp = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'report-emp',
        password: 'password123',
        fullName: 'Report Emp',
        role: 'EMPLOYEE',
      })
      .expect(201);

    const empLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'report-emp', password: 'password123' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/reports/income')
      .set('Authorization', `Bearer ${empLogin.body.accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/reports/today')
      .set('Authorization', `Bearer ${empLogin.body.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/users/${emp.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Add today's expense and check /reports/today and /reports/income
    const todayIso = new Date().toISOString();
    const exp = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Coffee',
        amount: '35.50',
        note: '',
        spentAt: todayIso,
      })
      .expect(201);

    const todayReport = await request(app.getHttpServer())
      .get('/reports/today')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Earlier e2e test created receipts 1001 (100.00) and 1002 (50.00) today -> 150.00 sales
    expect(todayReport.body.totalSales).toBe('150.00');
    expect(todayReport.body.totalExpenses).toBe('35.50');
    expect(todayReport.body.net).toBe('114.50');

    const rangedReport = await request(app.getHttpServer())
      .get(
        `/reports/income?from=${todayReport.body.from}&to=${todayReport.body.to}`,
      )
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(rangedReport.body).toEqual(todayReport.body);

    // Invalid calendar date rejected with 400
    await request(app.getHttpServer())
      .get('/reports/income?from=2026-02-30&to=2026-02-30')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .delete(`/expenses/${exp.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
