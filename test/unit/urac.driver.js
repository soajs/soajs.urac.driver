"use strict";

const coreModules = require("soajs.core.modules");
const core = coreModules.core;
const helper = require("../helper.js");
const driver = helper.requireModule('./index.js');
const assert = require('assert');

describe("Unit test for: urac.driver", function () {
	let id = null;
	let soajs = {
		"meta": core.meta,
		"tenant": {
			"code": "TES0",
			"id": "5c0e74ba9acc3c5a84a51259"
		},
		"servicesConfig": {
			"urac": {}
		},
		"registry": {
			"tenantMetaDB": {
				"urac": {
					"prefix": "",
					"cluster": "test_cluster",
					"name": "#TENANT_NAME#_urac",
					"servers": [
						{
							"host": "127.0.0.1",
							"port": 27017
						}
					],
					"credentials": null,
					"streaming": {
						"batchSize": 1000
					},
					"URLParam": {
						"useUnifiedTopology": true
					},
					"timeConnected": 1552747598093
				}
			}
		},
		"log": {
			"error": (msg) => {
				console.log(msg);
			},
			"debug": (msg) => {
				console.log(msg);
			}
		},
		"config": helper.requireModule("./config.js")
	};
	it.skip("test - login - error model", function (done) {
		soajs.tenant = {
			"code": "TES0",
			"id": "5c0e74ba9acc3c5a84a51259"
		};
		soajs.servicesConfig.urac.model = "oracle";
		driver.modelInit = false;
		driver.login(soajs, {}, (error) => {
			assert.equal(error.code, "601");
			done();
		});
	});
	it("test - login - error user", function (done) {
		soajs.servicesConfig.urac.model = "mongo";
		driver.login(soajs, {}, (error) => {
			assert.equal(error.code, "403");
			done();
		});
	});
	it("test - login - error password", function (done) {
		let input = {
			"username": "owner"
		};
		driver.login(soajs, input, (error) => {
			assert.equal(error.code, "402");
			done();
		});
	});
	it("test - login", function (done) {
		let input = {
			"username": "owner",
			"password": "password"
		};
		driver.login(soajs, input, (error, record) => {
			assert.equal(record.email, 'me@localhost.com');
			done();
		});
	});
	it("test - login - wrong user", function (done) {
		let input = {
			"username": "owner1",
			"password": "password"
		};
		driver.login(soajs, input, (error) => {
			assert.equal(error.code, "403");
			done();
		});
	});

	it("test - getRecord - phone", function (done) {
		let input = {
			"phone": "16179010000"
		};
		driver.getRecord(soajs, input, (error, record) => {
			assert.equal(record.email, 'me@localhost.com');
			id = record._id.toString();
			done();
		});
	});
	it("test - getRecord - username", function (done) {
		let input = {
			"username": "owner"
		};
		driver.getRecord(soajs, input, (error, record) => {
			assert.equal(record.email, 'me@localhost.com');
			id = record._id.toString();
			done();
		});
	});
	it("test - getRecord - id", function (done) {
		let input = {
			"id": id
		};
		driver.getRecord(soajs, input, (error, record) => {
			assert.equal(record.email, 'me@localhost.com');
			done();
		});
	});
	it("test - getRecord - id error", function (done) {
		let input = {
			"id": "777777777"
		};
		driver.getRecord(soajs, input, (error) => {
			assert.equal(error.code, "404");
			done();
		});
	});
	it("test - getRecord - error tenant", function (done) {
		let input = {
			"id": id
		};
		soajs.tenant.id = "9999999999";
		driver.getRecord(soajs, input, (error) => {
			assert.equal(error.code, "407");
			done();
		});
	});

	it("test - save user", function (done) {
		let user = {
			"firstName": "mathieu",
			"lastName": "hage",
			"email": "mathieu@soajs.org",
			"password": '',
			"username": "11111111111",
			"id": "11111111111",
			"accessToken": "44a5399dcce96325fadfab908e614bf00e6fe967",
			"refreshToken": "ddfd5eb42417b480471b4cec06381244658ffc7a"
		};
		let input = { "user": user, "mode": "facebook" };

		driver.saveUser(soajs, input, (error, response) => {
			assert.equal(response.username, "11111111111");
			done();
		});
	});

	describe("social login with the email of an existing account", function () {
		let profile = (emailVerified) => {
			return {
				"user": {
					"firstName": "attacker",
					"lastName": "attacker",
					"email": "me@localhost.com",
					"username": "attacker_google_sub_123",
					"id": "attacker_google_sub_123",
					"emailVerified": emailVerified,
					"accessToken": "attacker_access",
					"refreshToken": "attacker_refresh"
				},
				"mode": "google"
			};
		};
		// the driver calls back from inside a promise, a failed assert would be swallowed
		let check = (done, fn) => {
			try {
				fn();
				done();
			} catch (e) {
				done(e);
			}
		};

		// earlier tests move soajs to other tenants, the owner lives in TES0
		let ownerSoajs = () => Object.assign({}, soajs, { "tenant": { "code": "TES0", "id": "5c0e74ba9acc3c5a84a51259" } });

		it("an unverified email is refused and the owner account is not linked", function (done) {
			driver.saveUser(ownerSoajs(), profile(false), (error, record) => {
				check(done, () => {
					//NOTE: the caller gets the generic login error, it does not tell whether an account uses the email
					assert.ok(error);
					assert.equal(error.code, 403);
					assert.ok(!record);
				});
			});
		});

		it("the owner account still has no google login linked", function (done) {
			driver.getRecord(ownerSoajs(), { "username": "owner" }, (error, record) => {
				check(done, () => {
					assert.ifError(error);
					assert.equal(record.email, "me@localhost.com");
					assert.ok(!record.socialId || !record.socialId.google);
				});
			});
		});
	});

	describe("invited to a sub tenant with no groups", function () {
		let subTenant = {
			"id": "5c0e74ba9acc3c5a84a51253",
			"code": "TES3",
			"main": {
				"code": "TES0",
				"id": "5c0e74ba9acc3c5a84a51259"
			}
		};
		let subSoajs = null;
		// the driver calls back from inside a promise, so a failed assert would be
		// swallowed and the test would time out; hand the failure to done instead
		let check = (done, error, record) => {
			try {
				assert.ifError(error);
				assert.equal(record.tenant.id, subTenant.id);
				assert.deepStrictEqual(record.groups, []);
				done();
			} catch (e) {
				done(e);
			}
		};
		before(function () {
			subSoajs = Object.assign({}, soajs, { "tenant": subTenant });
			subSoajs.servicesConfig.urac.model = "mongo";
		});
		it("test - login - gets the invited tenant, not the home tenant groups", function (done) {
			let input = {
				"username": "owner",
				"password": "password"
			};
			driver.login(subSoajs, input, (error, record) => {
				check(done, error, record);
			});
		});
		it("test - getRecord - gets the invited tenant, not the home tenant groups", function (done) {
			driver.getRecord(subSoajs, { "username": "owner" }, (error, record) => {
				check(done, error, record);
			});
		});
	});

	describe("getRecord with an id and a username", function () {
		const Mongo = coreModules.mongo;
		const tenant = { "id": "5c0e74ba9acc3c5a84a51259", "code": "TES0" };
		// made-up ids: a and b are stored, gone never is
		const a = "6b3000000000000000000a01";
		const b = "6b3000000000000000000b01";
		const c = "6b3000000000000000000c01";
		const d = "6b3000000000000000000d01";
		const gone = "6b30000000000000000000ff";
		const e = "6b3000000000000000000e01";
		const f = "6b3000000000000000000f01";
		const g = "6b3000000000000000000a02";
		let mongo = null;
		let tes0 = () => Object.assign({}, soajs, { "tenant": tenant });
		let user = (id, username, email, status) => {
			return {
				"_id": mongo.ObjectId(id), "username": username, "email": email, "firstName": "made", "lastName": "up",
				"status": status || "active", "profile": {}, "groups": [], "config": {}, "tenant": tenant, "ts": 1
			};
		};
		// the driver calls back from inside a promise, a failed assert would be swallowed
		let check = (done, fn) => {
			try {
				fn();
				done();
			} catch (e) {
				done(e);
			}
		};
		let ids = [a, b, c, d, e, f, g];

		before(function (done) {
			let conf = JSON.parse(JSON.stringify(soajs.registry.tenantMetaDB.urac));
			conf.name = "TES0_urac";
			mongo = new Mongo(conf);
			let records = [
				user(a, "alice2", "alice2@example.test"),
				user(b, "alice", "alice@example.test"),
				user(c, "a@example.test", "c@example.test"),
				user(d, "dee", "a@example.test"),
				user(e, "eve", "eve@example.test", "inactive"),
				user(f, "fay", "fay@example.test", "pendingJoin"),
				user(g, "gus", "gus@example.test", "locked")
			];
			mongo.insertMany("users", records, null, false, (error) => {
				assert.ifError(error);
				done();
			});
		});

		after(function (done) {
			mongo.deleteMany("users", { "_id": { "$in": ids.map((id) => mongo.ObjectId(id)) } }, null, () => {
				mongo.closeDb();
				done();
			});
		});

		it("finds the user by id, not another user holding the username", function (done) {
			driver.getRecord(tes0(), { "id": a, "username": "alice" }, (error, record) => {
				check(done, () => {
					assert.ifError(error);
					assert.equal(record._id.toString(), a);
					assert.equal(record.username, "alice2");
				});
			});
		});

		it("answers 403 for an id that is not stored, whoever holds the username", function (done) {
			driver.getRecord(tes0(), { "id": gone, "username": "alice" }, (error, record) => {
				check(done, () => {
					assert.ok(error);
					assert.equal(error.code, 403);
					assert.ok(!record);
				});
			});
		});

		it("finds the user by id when the username reads as an email another user holds", function (done) {
			driver.getRecord(tes0(), { "id": c, "username": "a@example.test" }, (error, record) => {
				check(done, () => {
					assert.ifError(error);
					assert.equal(record._id.toString(), c);
				});
			});
		});

		it("answers 403 for an id that is not stored, whoever holds the email", function (done) {
			driver.getRecord(tes0(), { "id": gone, "username": "a@example.test" }, (error, record) => {
				check(done, () => {
					assert.ok(error);
					assert.equal(error.code, 403);
					assert.ok(!record);
				});
			});
		});

		it("finds by username, by email and by phone when no id is given", function (done) {
			driver.getRecord(tes0(), { "username": "alice" }, (e1, byUsername) => {
				driver.getRecord(tes0(), { "username": "a@example.test" }, (e2, byEmail) => {
					driver.getRecord(tes0(), { "phone": "16179010000" }, (e3, byPhone) => {
						check(done, () => {
							assert.ifError(e1);
							assert.ifError(e2);
							assert.ifError(e3);
							assert.equal(byUsername._id.toString(), b);
							assert.equal(byEmail._id.toString(), d);
							assert.equal(byPhone.email, "me@localhost.com");
						});
					});
				});
			});
		});

		// with a username or a phone, the user found by id must be active, as a user found by name
		[
			["an inactive user, its own username", { "id": e, "username": "eve" }, 406],
			["an inactive user, another user's username", { "id": e, "username": "alice" }, 406],
			["an inactive user, a username nobody holds", { "id": e, "username": "nobody" }, 406],
			["an inactive user, with a phone", { "id": e, "phone": "16170000000" }, 406],
			["a pending user", { "id": f, "username": "fay" }, 405],
			["a user of another status", { "id": g, "username": "gus" }, 403],
			["an inactive user by _id, with a username", { "_id": e, "username": "eve" }, 406]
		].forEach(([name, input, status]) => {
			it("answers " + status + " for " + name, function (done) {
				driver.getRecord(tes0(), input, (error, record) => {
					check(done, () => {
						assert.ok(error);
						assert.equal(error.code, status);
						assert.ok(!record);
					});
				});
			});
		});

		it("finds an inactive user by id or _id alone, as before", function (done) {
			driver.getRecord(tes0(), { "id": e }, (e1, byId) => {
				driver.getRecord(tes0(), { "_id": e }, (e2, byUnderscoreId) => {
					check(done, () => {
						assert.ifError(e1);
						assert.ifError(e2);
						assert.equal(byId._id.toString(), e);
						assert.equal(byUnderscoreId._id.toString(), e);
					});
				});
			});
		});

		it("finds the user by _id", function (done) {
			this.timeout(5000);
			driver.getRecord(tes0(), { "_id": a }, (error, record) => {
				check(done, () => {
					assert.ifError(error);
					assert.equal(record._id.toString(), a);
				});
			});
		});

		it("answers 404 for an _id that is not an id", function (done) {
			this.timeout(5000);
			driver.getRecord(tes0(), { "_id": "777777777" }, (error) => {
				check(done, () => {
					assert.ok(error);
					assert.equal(error.code, 404);
				});
			});
		});
	});
});
