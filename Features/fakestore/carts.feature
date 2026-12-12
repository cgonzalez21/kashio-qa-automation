@fakestore @carts
Feature: FakeStoreAPI - Carts
  As a quality team
  We want to validate every cart endpoint
  So that shopping carts honor their contract for reads and writes

  @smoke @regression
  Scenario Outline: List carts with limit <limit>
    When I request the list of carts with limit <limit>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response is a list with exactly <limit> items
    And every item in the list matches the "cart" schema

    Examples:
      | limit |
      | 1     |
      | 3     |

  @regression
  Scenario Outline: List carts sorted in <order> order
    When I request the list of carts with limit <limit> sorted in <order> order
    Then the response status code is 200
    And the list is sorted by "id" in <order> order

    Examples:
      | limit | order |
      | 4     | asc   |
      | 4     | desc  |

  @regression
  Scenario Outline: List carts dated between <startDate> and <endDate>
    When I request the carts dated between "<startDate>" and "<endDate>"
    Then the response status code is 200
    And the response is a list with at least <minimum> items
    And every item in the list matches the "cart" schema
    And every item in the list has the date "date" between "<startDate>" and "<endDate>"

    Examples:
      | startDate  | endDate    | minimum |
      | 2020-01-01 | 2020-01-31 | 1       |
      | 2020-03-01 | 2020-03-31 | 1       |
      # A range without carts answers 200 with an empty list.
      | 2030-01-01 | 2030-01-31 | 0       |

  @smoke @regression
  Scenario Outline: Get the existing cart with id <id>
    When I request the cart with id <id>
    Then the response status code is 200
    And the response header "content-type" contains "application/json"
    And the response matches the "cart" schema
    And the response field "id" equals "<id>"

    Examples:
      | id |
      | 1  |
      | 7  |

  @regression @negative
  Scenario Outline: Get the non-existent cart with id <id>
    When I request the cart with id <id>
    Then the response status code is 200
    And the response body is empty

    Examples:
      | id    |
      | 0     |
      | 99999 |

  @regression
  Scenario Outline: List the carts of the user with id <userId>
    When I request the carts of the user with id <userId>
    Then the response status code is 200
    And the response is a list with at least <minimum> items
    And every item in the list matches the "cart" schema
    And every item in the list has the field "userId" equal to "<userId>"

    Examples:
      | userId | minimum |
      | 1      | 1       |
      | 2      | 1       |
      # A user without carts answers 200 with an empty list.
      | 99999  | 0       |

  @smoke @regression @write
  Scenario Outline: Create a cart for the user <userId> with product <productId>
    When I create a cart with:
      | userId                | <userId>    |
      | date                  | <date>      |
      | products[0].productId | <productId> |
      | products[0].quantity  | <quantity>  |
    Then the response status code is 201
    And the response header "content-type" contains "application/json"
    And the response matches the "cart" schema
    And the response field "id" is a positive integer
    And the response reflects the sent payload
    And I store the response field "id" as "createdCartId"
    # The created id is reused, and the API confirms it did not persist the cart.
    When I request the cart with the stored id "createdCartId"
    Then the response status code is 200
    And the response body is empty

    Examples:
      | userId | date       | productId | quantity |
      | 1      | 2026-01-15 | 5         | 2        |
      | 3      | 2026-02-01 | 18        | 1        |

  @regression @negative @write
  Scenario Outline: Create a cart with the invalid body <body>
    When I create a cart with the raw body '<body>'
    Then the response status code is <status>
    And the response body contains the text '<expectedText>'

    Examples:
      | body        | status | expectedText |
      | {"userId":  | 400    | Bad Request  |
      | not-json    | 400    | Bad Request  |
      # Known limitation: an empty object is accepted because the API validates no fields.
      | {}          | 201    | "id"         |

  @smoke @regression @write
  Scenario Outline: Replace the cart with id <id>
    When I replace the cart with id <id> with:
      | userId                | <userId>    |
      | date                  | <date>      |
      | products[0].productId | <productId> |
      | products[0].quantity  | <quantity>  |
    Then the response status code is 200
    And the response matches the "cart" schema
    And the response field "id" equals "<id>"
    And the response reflects the sent payload

    Examples:
      | id | userId | date       | productId | quantity |
      | 1  | 2      | 2026-03-10 | 9         | 4        |
      | 5  | 4      | 2026-04-22 | 3         | 1        |

  @regression @write
  Scenario Outline: Partially update the <field> of the cart with id <id>
    When I partially update the cart with id <id> with:
      | <field> | <value> |
    Then the response status code is 200
    And the response field "id" equals "<id>"
    And the response field "<field>" equals "<value>"

    Examples:
      | id | field  | value      |
      | 1  | userId | 3          |
      | 2  | date   | 2026-05-05 |

  @regression @negative @write
  Scenario Outline: Update the non-existent cart with id <id>
    When I replace the cart with id <id> with:
      | userId | <userId> |
    Then the response status code is 200
    # The API echoes the payload with the requested id instead of answering 404.
    And the response field "id" equals "<id>"
    And the response field "userId" equals "<userId>"

    Examples:
      | id    | userId |
      | 99999 | 3      |
      | 88888 | 1      |

  @smoke @regression @write
  Scenario Outline: Delete the cart with id <id>
    When I delete the cart with id <id>
    Then the response status code is 200
    And the response matches the "cart" schema
    And the response field "id" equals "<id>"
    # The deleted cart is still returned afterwards: the API does not persist deletions.
    When I request the cart with id <id>
    Then the response status code is 200
    And the response field "id" equals "<id>"

    Examples:
      | id |
      | 1  |
      | 6  |

  @regression @negative @write
  Scenario Outline: Delete the non-existent cart with id <id>
    When I delete the cart with id <id>
    Then the response status code is 200
    And the response body is empty

    Examples:
      | id    |
      | 99999 |
      | 88888 |
